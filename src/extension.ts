import * as vscode from 'vscode';
import { executeAsyncTask } from './wslBridge';
import { MicroserviceTaskProvider } from './taskProvider';
import { WslManager } from './wslManager';
import { WorkspaceMounter } from './workspaceMounter';
import { WslNetworkManager } from './wslNetworkManager';

export function activate(context: vscode.ExtensionContext) {
	context.subscriptions.push(vscode.tasks.registerTaskProvider('devwsl2', new MicroserviceTaskProvider()));

	const register = (id: string, cb: (...args: any[]) => any) =>
		context.subscriptions.push(vscode.commands.registerCommand(id, cb));

	// Inside activate(context: vscode.ExtensionContext)
	register('devwsl2.copyBaselineScripts', async () => {
		try {
			await (new WslManager()).copyBaselineScripts(context.extensionUri);
		} catch (error: any) {
			vscode.window.showErrorMessage(`Failed to copy baseline: ${error.message}`);
		}
	});
	
	register('devwsl2.provisionEnvironment', () => executeAsyncTask("Provisioning...", (p) => (new WslManager()).provisionEnvironment(context.globalStorageUri, p)));

	register('devwsl2.unregisterEnvironment', async () => {
		if (await vscode.window.showWarningMessage("Permanently delete environment?", { modal: true }, "Yes") === "Yes") {
			await executeAsyncTask("Unregistering...", () => (new WslManager()).unregisterEnvironment());
		}
	});

	register('devwsl2.runWorkspaceScript', () => (new WslManager()).runWorkspaceScript());
	register('devwsl2.openInWsl', () => (new WorkspaceMounter()).reopenInWsl());
	register('devwsl2.terminateDistro', () => (new WslManager()).terminateDistro());
	register('devwsl2.restartDistro', () => executeAsyncTask("Restarting...", () => (new WslManager()).restartDistro().then()));

	register('devwsl2.getIpAddress', async () => {
		const ip = await (new WslNetworkManager()).getWslIpAddress();
		vscode.window.showInformationMessage(`WSL2 IP: ${ip}`);
	});
}

export function deactivate() { }