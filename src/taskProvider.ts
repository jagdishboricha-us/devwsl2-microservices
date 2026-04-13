import * as vscode from 'vscode';
import * as wslBridge from './wslBridge';

export class MicroserviceTaskProvider implements vscode.TaskProvider {
    static Type = 'devwsl2';
    static TypeName = 'DevWSL2';

    public async provideTasks(): Promise<vscode.Task[]> {
        const tasks: vscode.Task[] = [];

        // ---------------------------------------------------------
        // Task 1: Publish .NET project
        // ---------------------------------------------------------
        const buildTask = new vscode.Task(
            { type: MicroserviceTaskProvider.Type, task: 'build-publish-dotnet' },
            vscode.TaskScope.Workspace,
            'Build and publish ASP.Net Web and API project',
            MicroserviceTaskProvider.TypeName,
            wslBridge.buildTaskExecution('dotnet publish /p:PublishProfile=DefaultContainer')
        );
        buildTask.problemMatchers = ['$msCompile'];
        tasks.push(buildTask);

        // ---------------------------------------------------------
        // Task 2: Deploy Manifests to Minikube
        // ---------------------------------------------------------
        const deployTask = new vscode.Task(
            { type: MicroserviceTaskProvider.Type, task: 'deploy-k8s' },
            vscode.TaskScope.Workspace,
            'Deploy to docker/Kubernetes',
            MicroserviceTaskProvider.TypeName,
            wslBridge.buildTaskExecution('eval $(minikube docker-env) && minikube kubectl -- apply -f ./k8s/')
        );
        deployTask.problemMatchers = [];
        tasks.push(deployTask);

        // ---------------------------------------------------------
        // Task 3: Create k3d Cluster
        // ---------------------------------------------------------
        const createK3dTask = new vscode.Task(
            { type: MicroserviceTaskProvider.Type, task: 'create-k3d-cluster' },
            vscode.TaskScope.Workspace,
            'Create k3d cluster from k3d.yml',
            MicroserviceTaskProvider.TypeName,
            wslBridge.buildTaskExecution('k3d cluster create --config ./k3d.yml')
        );
        createK3dTask.problemMatchers = [];
        tasks.push(createK3dTask);

        // ---------------------------------------------------------
        // Task 4: Deploy Manifests to k3d
        // ---------------------------------------------------------
        const deployK3dTask = new vscode.Task(
            { type: MicroserviceTaskProvider.Type, task: 'deploy-k3d' },
            vscode.TaskScope.Workspace,
            'Deploy all manifests in the /k8s directory to k3d cluster',
            MicroserviceTaskProvider.TypeName,
            wslBridge.buildTaskExecution('kubectl apply -f ./k8s/')
        );
        deployK3dTask.problemMatchers = [];
        tasks.push(deployK3dTask);

        // ---------------------------------------------------------
        // Task 5: Docker Compose Up
        // ---------------------------------------------------------
        const composeUpTask = new vscode.Task(
            { type: MicroserviceTaskProvider.Type, task: 'docker-compose-up' },
            vscode.TaskScope.Workspace,
            'Start services using Docker Compose',
            MicroserviceTaskProvider.TypeName,
            wslBridge.buildTaskExecution('docker compose up -d --build')
        );
        composeUpTask.problemMatchers = [];
        tasks.push(composeUpTask);

        // ---------------------------------------------------------
        // Task 6: Docker Compose Down
        // ---------------------------------------------------------
        const composeDownTask = new vscode.Task(
            { type: MicroserviceTaskProvider.Type, task: 'docker-compose-down' },
            vscode.TaskScope.Workspace,
            'Stop services using Docker Compose',
            MicroserviceTaskProvider.TypeName,
            wslBridge.buildTaskExecution('docker compose down')
        );
        composeDownTask.problemMatchers = [];
        tasks.push(composeDownTask);

        return tasks;
    }

    public resolveTask(_task: vscode.Task): vscode.Task | undefined {
        return undefined;
    }
}