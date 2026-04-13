import * as fs from 'node:fs';
import * as https from 'node:https';
import * as path from 'node:path'; // <-- Added this missing import!
import * as vscode from 'vscode';

export class CacheManager {
    private cachePath: string;
    private fileName: string;
    private filePath: string;
    private rootfsUrl: string;

    constructor(globalStorageUri: vscode.Uri) {
        this.cachePath = globalStorageUri.fsPath;

        // Ensure the global storage directory exists
        // Native fs is perfectly safe here because globalStorage is always a local OS path!
        if (!fs.existsSync(this.cachePath)) {
            fs.mkdirSync(this.cachePath, { recursive: true });
        }

        const config = vscode.workspace.getConfiguration('devwsl2');
        this.rootfsUrl = config.get<string>('rootfsUrl')!;
        this.fileName = path.basename(new URL(this.rootfsUrl).pathname);
        this.filePath = path.join(this.cachePath, this.fileName);
    }

    public async getOrDownloadRootfs(): Promise<string> {
        if (fs.existsSync(this.filePath)) {
            vscode.window.showInformationMessage(`Using cached WSL2 Rootfs image.\n\t ` +
                `Cached file path: ${this.filePath} (${(fs.statSync(this.filePath).size / 1048576).toFixed(1)} MB)`);
            return this.filePath;
        }

        return await vscode.window.withProgress({
            location: vscode.ProgressLocation.Notification,
            title: "Downloading WSL2 Rootfs",
            cancellable: false
        }, (progress) => {
            return new Promise<string>((resolve, reject) => {
                const file = fs.createWriteStream(this.filePath);

                https.get(this.rootfsUrl, (response) => {
                    if (response.statusCode !== 200) {
                        reject(new Error(`Failed to download image: HTTP ${response.statusCode}`));
                        return;
                    }

                    const totalLength = parseInt(response.headers['content-length'] || '0', 10);
                    let downloaded = 0;
                    let lastReported = 0;

                    response.on('data', (chunk: Buffer) => {
                        downloaded += chunk.length;
                        if (totalLength > 0) {
                            const percent = Math.round((downloaded / totalLength) * 100);
                            // Report progress in increments to avoid UI thread spam
                            if (percent > lastReported) {
                                progress.report({
                                    message: `${percent}% (${(downloaded / 1048576).toFixed(1)} MB)`,
                                    increment: percent - lastReported
                                });
                                lastReported = percent;
                            }
                        }
                    });

                    response.pipe(file);

                    file.on('finish', () => {
                        vscode.window.showInformationMessage(`Done: Downloading WSL2 Rootfs`);
                        file.close();
                        resolve(this.filePath);
                    });
                }).on('error', (err: Error) => {
                    // It is safer to close the file stream before trying to delete the file
                    file.close(() => {
                        fs.unlink(this.filePath, () => {
                            reject(err);
                        });
                    });
                });
            });
        });
    }
}