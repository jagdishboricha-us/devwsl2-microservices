import * as assert from 'assert';
//import * as sinon from 'sinon';

// Import the modules you want to test
import { WslNetworkManager } from '../../src/wslNetworkManager';

suite('WslNetworkManager Test Suite', () => {
    // let sandbox: sinon.SinonSandbox;

    // // Runs before every test: creates a clean slate
    // setup(() => {
    //     sandbox = sinon.createSandbox();
    // });

    // Runs after every test: restores original functions
    // teardown(() => {
    //     sandbox.restore();
    // });

    test('getWslIpAddress returns the first correctly parsed IP', async () => {
        // 1. Setup the "Fake" environment
        // We force getDistroName to return a dummy name so it doesn't crash
        //sandbox.stub(helper, 'getDistroName').returns('devwsl2-test-workspace');
        
        // We force runShellCommandOnWSL to return a fake string, exactly like bash would
        //sandbox.stub(helper, 'runShellCommandOnWSL').resolves('192.168.1.100 172.17.0.1 \n');

        // 2. Run the actual code
        const manager = new WslNetworkManager();
        const ip = await manager.getWslIpAddress();

        // 3. Verify the logic worked (It should split by space and trim the newline)
        assert.strictEqual(ip, '192.168.1.100');
    });

    test('getWslIpAddress throws a clean error if execution fails', async () => {
        //sandbox.stub(helper, 'getDistroName').returns('devwsl2-test-workspace');
        
        // Force the shell command to throw an error
        //sandbox.stub(helper, 'runShellCommandOnWSL').rejects(new Error('WSL process crashed'));

        const manager = new WslNetworkManager();
        
        // Verify that our class catches the error and throws its custom UI-friendly error
        await assert.rejects(
            manager.getWslIpAddress(),
            new Error('Unable to retrieve WSL internal IP address.')
        );
    });
});