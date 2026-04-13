# Microservice Developer Cheat Sheet: Native WSL2 Environment

This cheat sheet is designed for a full-stack architect operating a cloud-native microservice environment locally. It focuses on the inner loop of development, covering the lifecycle from native Linux execution to container orchestration.

## 1. WSL2 Lifecycle Management

Managing the "Cold Boot" and active state of your local Linux instances.

| Command | Action | Context / Notes |
| :--- | :--- | :--- |
| `wsl -l -v` | List all distros | Verify which distros are running and their WSL version. |
| `wsl --terminate <distro_name>` | Terminate a running distro | Forces a clean shutdown. Required to apply changes made to `/etc/wsl.conf` (e.g., `systemd=true`). |
| `wsl --shutdown` | Kill all WSL instances | Use if the WSL virtual machine completely locks up. |
| `wsl -d <distro_name> -- true` | Trigger Cold Boot | A silent command that starts the distro in the background, initializing `systemd` and default users. |
| `ip route \| grep default` | Get WSL Host IP | Useful for routing traffic from the Windows host or VS Code port forwarding into the container bridge. |

## 2. Docker & .NET Image Building

Commands for building and managing container images locally before pushing to an orchestrator.

### .NET 8 Container Publishing

Modern .NET allows building containers directly without a Dockerfile.

```bash
# Publish a project directly to the local Docker daemon
dotnet publish /p:PublishProfile=DefaultContainer
```

### Docker Daemon Maintenance

```bash
docker images                  # List all local images (check sizes and tags)
docker rmi <image_id>          # Remove a specific image
docker system prune -a         # Clean up all unused containers, networks, and images (frees up VHDX space)
```

## 3. k3d Cluster Operations

`k3d` runs lightweight Kubernetes (k3s) nodes as Docker containers.

### Cluster Provisioning

```bash
# Create a cluster using an Infrastructure-as-Code config file
k3d cluster create --config ./k3d.yml

# Stop/Start cluster to save RAM when not actively developing
k3d cluster stop k3s-default
k3d cluster start k3s-default

# Completely tear down the cluster and its volumes
k3d cluster delete k3s-default
```

### The "Sideload" Workflow (Critical for Local Dev)

When building images locally, they exist in your host's Docker daemon, not inside the k3d nodes. You MUST inject them before deploying.

```bash
# Tag images cleanly for local dev to avoid Docker Hub conflicts
docker tag store:latest dev-store:latest

# Inject the image directly into the k3d node's containerd registry
k3d image import dev-store:latest dev-products:latest -c k3s-default
```

## 4. Kubernetes (kubectl) Deployment & Debugging

Navigating the deployment of microservices, focusing on common local development hurdles.

### Manifest Best Practices for Local Dev

To prevent Kubernetes from attempting to pull local images from the public internet (resulting in `ErrImagePull` or `authorization failed`), explicitly set the pull policy in your `deployment.yaml`:

```yaml
spec:
  containers:
  - name: storefrontend
    image: dev-store:latest       # Match the exact local tag
    imagePullPolicy: Never        # Or 'IfNotPresent'
```

### Pod Debugging & Inspection

| Command | Action | When to Use |
| :--- | :--- | :--- |
| `kubectl get pods -A` | List all pods across all namespaces | Quick health check. Look for `Running` vs `ImagePullBackOff`. |
| `kubectl describe pod <pod_name>` | Deep dive into pod events | Essential for diagnosing why a pod won't start (e.g., naming mismatches, pull errors). |
| `kubectl logs -f <pod_name>` | Stream pod stdout | Tailing application logs (Kestrel, ASP.NET output). |
| `kubectl delete pods --all` | Wipe all pods in namespace | Forces Deployments to spin up fresh pods. Useful if nodes were in a weird state. |
| `kubectl port-forward svc/<svc_name> 8080:80` | Map service to local port | Bypass ingress for direct testing of a specific microservice. |

## 5. Security & Authentication (Azure/Entra Context)

When architecting microservices that eventually deploy to the cloud, local dev often requires mimicking cloud-native identity.

* **Azure CLI Login:** Run `az login --use-device-code` within WSL to authenticate your local environment against your Microsoft Entra tenant.
* **Token Retrieval:** `az account get-access-token --resource <app_id>`
* **Secret Management:** Avoid hardcoding connection strings in WSL. Use `dotnet user-secrets` for local dev or mount configuration volumes in your local Kubernetes manifests to simulate Azure Key Vault injections.

## 6. Advanced Tools & Aliases

To speed up the inner loop, consider adopting TUI (Terminal UI) tools or adding aliases to your `~/.bashrc`.

* **K9s (`k9s`)**: A powerful terminal UI to interact with your Kubernetes clusters. Use it to rapidly view logs, shell into pods, and delete failed deployments without typing long `kubectl` commands.
* **Useful Bash Aliases**:
  
```bash
    alias k='kubectl'
    alias kd='kubectl describe pod'
    alias kl='kubectl logs -f'
    alias kclean='kubectl delete deployments --all'
```
