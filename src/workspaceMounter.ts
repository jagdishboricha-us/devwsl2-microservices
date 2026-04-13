import * as vscode from 'vscode';
import * as wslBridge from './wslBridge';

export class WorkspaceMounter {

    private async verifyWslExtension(): Promise<boolean> {
        const wslExt = vscode.extensions.getExtension('ms-vscode-remote.remote-wsl');
        if (!wslExt) {
            const userResponse = await vscode.window.showWarningMessage(
                "The official Remote - WSL extension is a required dependency. Install it now from the Marketplace?",
                "Install"
            );

            if (userResponse === "Install") {
                await vscode.commands.executeCommand('workbench.extensions.installExtension', 'ms-vscode-remote.remote-wsl');
                vscode.window.showInformationMessage("Extension is installing. Please trigger the reopen command again once it finishes.");
                return false;
            }
            return false;
        }
        return true;
    }

    public async reopenInWsl(): Promise<void> {
        const hasDependencies = await this.verifyWslExtension();
        if (!hasDependencies) { return; }

        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (!workspaceFolders || workspaceFolders.length === 0) {
            vscode.window.showErrorMessage("No active workspace folder to reopen.");
            return;
        }

        const winPath = workspaceFolders[0].uri.fsPath;
        const distroName = wslBridge.getDistroName();

        try {

            const linuxPath = await wslBridge.windowsPathToWsl(winPath, distroName);

            const remoteUri = vscode.Uri.from({
                scheme: 'vscode-remote',
                authority: `wsl+${distroName}`,
                path: linuxPath
            });

            await vscode.commands.executeCommand('vscode.openFolder', remoteUri, { forceNewWindow: false });

        } catch (error) {
            const msg = error instanceof Error ? error.message : String(error);
            vscode.window.showErrorMessage(`Failed to reopen in WSL: ${msg}`);
        }
    }
}