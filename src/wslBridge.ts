import * as vscode from 'vscode';
import { spawn, exec } from 'child_process';
import * as path from 'node:path';
import { promisify } from 'node:util';

const execAsync = promisify(exec);
let _outputChannel: vscode.OutputChannel | undefined;

/** Singleton getter for the extension output channel */
function getDevWslChannel(): vscode.OutputChannel {
  if (!_outputChannel) {
    _outputChannel = vscode.window.createOutputChannel("DevWSL2");
  }
  return _outputChannel;
}

export type RunOpts = {
  distro?: string;
  user?: string;
  mode?: 'terminal' | 'background';
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  outputChannel?: vscode.OutputChannel;
  silent?: boolean;
  host?: boolean; // Run command on Windows host
};

export type RunResult = {
  code: number;
  stdout: string;
  stderr: string;
};

function getExtConfig() {
  const cfg = vscode.workspace.getConfiguration('devwsl2');
  return {
    defaultUser: cfg.get<string>('defaultUser') ?? 'developer',
    preferTerminalForInteractive: cfg.get<boolean>('preferTerminalForInteractive') ?? true,
    backgroundTimeoutMs: cfg.get<number>('backgroundTimeoutMs') ?? 300000
  };
}

function isRemoteWsl(): boolean {
  return vscode.env.remoteName === 'wsl';
}

async function resolveTarget(opts?: RunOpts) {
  const cfg = getExtConfig();
  return {
    distro: opts?.distro ?? getDistroName(),
    user: opts?.user ?? cfg.defaultUser
  };
}

function buildWslArgs(distro: string, user: string, commandArgs: string[] = []) {
  const args = ['--distribution', distro, '--user', user, '--', ...commandArgs];
  return args;
}

function runInTerminal(name: string, fullCommand: string, cwd?: string) {
  const term = vscode.window.createTerminal({ name, cwd });
  term.show(true);
  term.sendText(fullCommand);
}

function escapeForBash(arg: string): string {
  // Enclose in single quotes and escape any existing single quotes
  return `'${arg.replace(/'/g, `'\\''`)}'`;
}

/** Core execution engine with stream sanitization */
function runInBackground(cmd: string, args: string[],
  opts?: { cwd?: string; env?: NodeJS.ProcessEnv; timeoutMs?: number; outputChannel?: vscode.OutputChannel }): Promise<RunResult> {
  return new Promise((resolve, reject) => {
    const baseEnv = {
      ...process.env,
      TERM: 'dumb',
      COLUMNS: '80',
      LINES: '24',
      DEBIAN_FRONTEND: 'noninteractive'
    };

    const child = spawn(cmd, args, {
      cwd: opts?.cwd,
      env: { ...baseEnv, ...(opts?.env || {}) },
      shell: false
    });

    let stdout = '';
    let stderr = '';
    let stdoutBuffer = '';
    let stderrBuffer = '';

    const processStreamData = (data: Buffer, isError: boolean) => {
      // Clean UTF-16/Null artifacts from wsl.exe
      const textChunk = data.toString().replace(/\0/g, '');
      if (isError) {
        stderr += textChunk;
      }
      else {
        stdout += textChunk;
      }

      if (opts?.outputChannel) {
        if (isError) {
          stderrBuffer += textChunk;
        } else {
          stdoutBuffer += textChunk;
        }
        const buffer = isError ? stderrBuffer : stdoutBuffer;

        if (buffer.includes('\n')) {
          const lines = buffer.split('\n');
          if (isError) {
            stderrBuffer = lines.pop() || '';
          } else {
            stdoutBuffer = lines.pop() || '';
          }

          lines.forEach(line => {
            // Collapse in-place progress updates (\r)
            const segments = line.split('\r').map(s => s.trim()).filter(s => s.length > 0);
            const cleanLine = segments.length > 0 ? segments[segments.length - 1] : line.trim();
            if (cleanLine) {
              opts.outputChannel?.appendLine(cleanLine);
            }
          });
        }
      }
    };

    child.stdout?.on('data', d => processStreamData(d, false));
    child.stderr?.on('data', d => processStreamData(d, true));
    child.on('error', err => reject(err));

    let finished = false;
    child.on('close', (code?: number) => {
      if (!finished) {
        finished = true;
        resolve({ code: code ?? 0, stdout, stderr });
      }
    });

    if (opts?.timeoutMs) {
      setTimeout(() => {
        if (!finished) {
          try { child.kill(); } catch { }
          finished = true;
          resolve({ code: 124, stdout, stderr: stderr + '\n[timeout]' });
        }
      }, opts.timeoutMs);
    }
  });
}

/** Execute a shell command with automatic host/guest routing */
export async function executeCommand(command: string, opts?: RunOpts): Promise<RunResult | void> {
  const cfg = getExtConfig();
  const isRemote = isRemoteWsl();
  const resolved = await resolveTarget(opts);
  const channel = opts?.silent ? undefined : getDevWslChannel();

  if (channel && !opts?.silent) {
    channel.show(true);
  }

  // 1. Host Mode (Direct Windows Execution)
  if (opts?.host && !isRemote) {
    const [bin, ...args] = command.split(' ');
    return runInBackground(bin, args, { ...opts, outputChannel: channel });
  }

  // 2. Determine Execution Mode
  let mode = opts?.mode;
  if (!mode) {
    const interactiveHints = /\b(read\s+|sudo\s+-p|passwd\b|--interactive\b)/i;
    mode = (interactiveHints.test(command) || cfg.preferTerminalForInteractive) ? 'terminal' : 'background';
  }

  // 3. Routing Logic
  if (isRemote) {
    const remoteCmd = resolved.user === 'root'
      ? `sudo bash -lc ${escapeForBash(command)}`
      : command;

    if (mode === 'terminal') {
      runInTerminal('DevWSL Command', remoteCmd, opts?.cwd);
      return;
    } else {
      return runInBackground('bash', ['-lc', remoteCmd],
        { cwd: opts?.cwd, env: opts?.env, timeoutMs: cfg.backgroundTimeoutMs, outputChannel: channel });
    }
  } else {
    // Windows Host -> WSL Guest
    const bashCmd = ['bash', '-lc', command];
    const args = buildWslArgs(resolved.distro, resolved.user, bashCmd);

    if (mode === 'terminal') {
      const quoted = args.map(a => (/\s/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a)).join(' ');
      runInTerminal('DevWSL Command (Host)', `wsl.exe ${quoted}`, opts?.cwd);
      return;
    }
    return runInBackground('wsl.exe', args, {
      cwd: opts?.cwd,
      env: opts?.env,
      timeoutMs: cfg.backgroundTimeoutMs,
      outputChannel: channel
    });
  }
}

/** Execute a bash script with automatic CRLF/Path sanitization */
export async function executeScript(scriptPath: string, args: string[] = [], opts?: RunOpts): Promise<RunResult | void> {
  const isRemote = isRemoteWsl();
  const resolved = await resolveTarget(opts);
  const wslPath = isRemote ? scriptPath : await windowsPathToWsl(scriptPath, resolved.distro);
  const argsString = args.length > 0 ? ` ${args.join(' ')}` : '';

  // Sanitize line endings before execution
  const safeCommandChain = `sed -i 's/\\r$//' "${wslPath}" && bash "${wslPath}"${argsString}`;
  return executeCommand(safeCommandChain, opts);
}

export function getDistroName(): string {
  const workspaceFolders = vscode.workspace.workspaceFolders;
  const baseName = workspaceFolders ? path.basename(workspaceFolders[0].uri.fsPath) : 'default';
  return `devwsl2-${baseName.toLowerCase()}`;
}

export async function windowsPathToWsl(winPath: string, distro: string): Promise<string> {
  if (!winPath || (winPath.startsWith('/') && !winPath.match(/^[A-Za-z]:/))) {
    return winPath;
  }
  try {
    const safeWinPath = winPath.replace(/\\/g, '\\\\');
    const { stdout } = await execAsync(`wsl.exe -d ${distro} -e wslpath -u "${safeWinPath}"`);
    return stdout.trim();
  } catch {
    return winPath.replace(/\\/g, '/');
  }
}

export function getWorkspacePath(subfolders: string | string[] = []): string {
  const workspaceFolders = vscode.workspace.workspaceFolders;
  if (!workspaceFolders) {
    throw new Error("No active workspace found.");
  }
  const foldersArray = Array.isArray(subfolders) ? subfolders : [subfolders];
  return path.join(workspaceFolders[0].uri.fsPath, ...foldersArray).replace(/\\/g, '/');
}

export async function workspacePathExists(subfolders: string | string[]): Promise<boolean> {
  const workspaceFolders = vscode.workspace.workspaceFolders;
  if (!workspaceFolders) {
    return false;
  }
  const targetUri = vscode.Uri.joinPath(workspaceFolders[0].uri, ...(Array.isArray(subfolders) ? subfolders : [subfolders]));
  try { await vscode.workspace.fs.stat(targetUri); return true; } catch { return false; }
}

export function buildTaskExecution(command: string, opts?: RunOpts): vscode.ShellExecution {
  const isRemote = isRemoteWsl();
  const distro = opts?.distro ?? getDistroName();
  return isRemote
    ? new vscode.ShellExecution(command)
    : new vscode.ShellExecution('wsl.exe', ['-d', distro, '--', 'bash', '-c', command]);
}

/** Progress notification wrapper */
export async function executeAsyncTask(
  message: string,
  taskLogic: (progress: vscode.Progress<{ message?: string; increment?: number }>) => Promise<void>
) {
  await vscode.window.withProgress({
    location: vscode.ProgressLocation.Notification,
    title: message,
    cancellable: false
  }, async (progress) => {
    try {
      await taskLogic(progress);
      vscode.window.showInformationMessage(`Done: ${message}`);
    } catch (error: any) {
      vscode.window.showErrorMessage(`Error: ${error.message}`);
    }
  });
}