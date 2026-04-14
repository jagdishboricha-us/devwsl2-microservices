import * as vscode from 'vscode';
import * as wslBridge from './wslBridge';
import { CacheManager } from './cacheManager';
import { WorkspaceMounter } from './workspaceMounter';

export class WslManager {
    private distroName: string;

    constructor() {
        this.distroName = wslBridge.getDistroName();
    }
    
    /** Copies the bundled .wsl2-scripts baseline into the active workspace.*/
    public async copyBaselineScripts(extensionUri: vscode.Uri) {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders) {
            throw new Error("No active workspace found.");
        }

        const sourceUri = vscode.Uri.joinPath(extensionUri, '.wsl2-scripts');
        const targetUri = vscode.Uri.joinPath(workspaceFolders[0].uri, '.wsl2-scripts');

        // Check if target already exists to prevent accidental overwrites
        try {
            await vscode.workspace.fs.stat(targetUri);
            const choice = await vscode.window.showWarningMessage(
                "The .wsl2-scripts folder already exists. Overwrite with baseline?",
                { modal: true },
                "Yes", "No"
            );
            if (choice !== "Yes") {
                return;
            }
        } catch {
            // Folder doesn't exist, proceed with copy
        }

        await vscode.workspace.fs.copy(sourceUri, targetUri, { overwrite: true });
        vscode.window.showInformationMessage("Toolchain baseline scripts copied successfully.");
    }

    /** Provisions a dedicated WSL2 environment for the workspace */
    public async provisionEnvironment(storageUri: vscode.Uri, progress: vscode.Progress<{ message?: string; increment?: number }>) {
        const config = vscode.workspace.getConfiguration('devwsl2');
        const defaultUser = config.get<string>('defaultUser') || 'developer';

        progress.report({ message: "Downloading Linux RootFS..." });
        const tarballPath = await (new CacheManager(storageUri)).getOrDownloadRootfs();

        progress.report({ message: "Importing WSL2 Distribution..." });
        const installDirString = wslBridge.getWorkspacePath('.devwsl2');
        await vscode.workspace.fs.createDirectory(vscode.Uri.file(installDirString));

        try {
            const importCmd = `wsl.exe --import ${this.distroName} ${installDirString} ${tarballPath} --version 2`;
            const result = await wslBridge.executeCommand(importCmd, { host: true });
            if (result?.code !== 0) {
                throw new Error(result?.stderr || result?.stdout);
            }
        } catch (error: any) {
            if (error.message.includes('already exists')) {
                const confirm = await vscode.window.showWarningMessage("Distro already exists. Reopen in existing?", "Yes");
                if (confirm === 'Yes') {
                    await (new WorkspaceMounter()).reopenInWsl();
                }
                return;
            }
            throw error;
        }

        progress.report({ message: `Configuring user: ${defaultUser}...` });
        const userCmd = `useradd -m -s /bin/bash ${defaultUser} && usermod -aG sudo ${defaultUser} && echo '${defaultUser} ALL=(ALL) NOPASSWD:ALL' > /etc/sudoers.d/${defaultUser}`;
        await wslBridge.executeCommand(userCmd, { user: 'root' });

        progress.report({ message: "Initializing systemd..." });
        const bootCmd = `echo -e '[boot]\\nsystemd=true\\n\\n[user]\\ndefault=${defaultUser}' > /etc/wsl.conf`;
        await wslBridge.executeCommand(bootCmd, { user: 'root' });

        if (await wslBridge.workspacePathExists(['.wsl2-scripts', 'install-toolchain.sh'])) {
            progress.report({ message: "Bootstrapping toolchains..." });
            const result = await wslBridge.executeScript(wslBridge.getWorkspacePath(['.wsl2-scripts', 'install-toolchain.sh']), [], { user: 'root' });
            if (result && result.code !== 0) {
                throw new Error(result.stderr || "Toolchain bootstrap failed.");
            }
        }

        progress.report({ message: "Restarting environment..." });
        if (await this.restartDistro()) {
            await (new WorkspaceMounter()).reopenInWsl();
        } else {
            throw new Error("Provisioned, but failed to restart. Please try manual 'Open in WSL'.");
        }
    }

    /** Runs a selected script from the .wsl2-scripts directory */
    async runWorkspaceScript() {
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders) {
            return;
        }
        const scriptsUri = vscode.Uri.joinPath(workspaceFolders[0].uri, '.wsl2-scripts');
        if (!(await wslBridge.workspacePathExists('.wsl2-scripts'))) {
            vscode.window.showWarningMessage('No .wsl2-scripts folder found.');
            return;
        }
        const entries = await vscode.workspace.fs.readDirectory(scriptsUri);
        const files = entries
            .filter(([n, t]) => t === vscode.FileType.File && n.endsWith('.sh'))
            .map(([n]) => n);

        if (files.length === 0) {
            vscode.window.showWarningMessage('No .sh files found.');
            return;
        }

        const selected = await vscode.window.showQuickPick(files, { placeHolder: 'Select a script' });
        if (selected) {
            const scriptPathString = wslBridge.getWorkspacePath(['.wsl2-scripts', selected]);
            await wslBridge.executeScript(scriptPathString, [], { user: 'root', mode: 'terminal' });
        }
    }

    async terminateDistro() {
        const result = await wslBridge.executeCommand(`wsl.exe --terminate ${this.distroName}`, { host: true });
        if (result?.code !== 0) {
            throw new Error(result?.stderr || result?.stdout);
        }
    }

    /** Gracefully restarts the distro with a 3-attempt retry loop */
    async restartDistro(): Promise<boolean> {
        for (let attempt = 1; attempt <= 3; attempt++) {
            try {
                await wslBridge.executeCommand(`wsl.exe --terminate ${this.distroName}`, { host: true, silent: true });
                await new Promise(r => setTimeout(r, 2000));
                const result = await wslBridge.executeCommand(`wsl.exe -d ${this.distroName} -- true`, { host: true, silent: true });
                if (result?.code === 0) {
                    return true;
                }
            } catch { }
            await new Promise(r => setTimeout(r, 1000));
        }
        return false;
    }

    async unregisterEnvironment() {
        const result = await wslBridge.executeCommand(`wsl.exe --unregister ${this.distroName}`, { host: true });
        if (result?.code !== 0) {
            throw new Error(result?.stderr || result?.stdout);
        }
    }
}