// Update with your actual import path
import * as wslBridge from './wslBridge';

export class WslNetworkManager {


    // Retrieves the internal IP address of the WSL distribution.
    public async getWslIpAddress(): Promise<string> {
        try {

            const output = await wslBridge.executeCommand('hostname -I',{silent:true});
            // Extract the primary IPv4 address
            // The wrapper already trims the output, but we split by space to get the first IP
            return output ? output.stdout.split(' ')[0].trim() : '';

        } catch (error) {
            // Catch any execution errors and throw a clean message for the UI
            throw new Error("Unable to retrieve WSL internal IP address.");
        }
    }
}