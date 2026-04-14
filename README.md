# DevWSL2 Microservices

A native WSL2 alternative to Dev Containers, specifically optimized for building, testing, and deploying complex microservice architectures. Published by **Eclatos**.

## Overview: Why This Exists

While Dev Containers provide an excellent isolated environment for simple applications, they often introduce severe friction when developing complex microservices—especially when working with ASP.NET Core, Docker, and Kubernetes.

Testing these architectures typically requires nesting environments, such as running Docker-in-Docker (DinD) or Docker-out-of-Docker (DooD), to host applications inside the Dev Container. This creates a deeply nested, brittle architecture fraught with setup challenges, severe performance bottlenecks, and frequent networking failures.

**The Solution:** This extension provides the seamless, isolated setup of Dev Containers, but shifts the development environment directly to a dedicated, per-workspace WSL2 distribution. By bypassing the nested container layer, you get:

* **Massive Performance Gains:** Compiling and running code directly on WSL2 is significantly faster than inside nested containers.
* **Native Docker/K8s Integration:** Deploy and test your apps directly against Docker and Kubernetes (like k3d or Minikube) running natively on the WSL2 distro.
* **Simplified Networking:** Avoid the headache of bridging nested container networks.

---

## 🌟 Highlight: OS-Agnostic Execution Engine

The true superpower of this extension is its **OS-Agnostic Bridge**.

As a developer, you only need to write standard Linux `.sh` scripts. You do not need to worry about whether your VS Code window is currently running on the Windows Host UI or natively inside the Remote - WSL Extension Host.

When you trigger a script or task, DevWSL2 dynamically detects your environment:

* **Running from Windows?** It automatically translates your `C:\` paths to Linux `/mnt/c/` mounts, wraps the execution securely in `wsl.exe`, sanitizes Windows CRLF line-endings on the fly, and pipes the output.
* **Running from inside WSL?** It executes natively in `bash` with zero overhead.

Write once, run anywhere. The extension handles the boundaries.

---

## Configuration Settings

You can customize the behavior of the extension by modifying these settings in your VS Code `settings.json` or Workspace Settings:

| Setting | Default Value | Description |
| :--- | :--- | :--- |
| `devwsl2.rootfsUrl` | `https://cloud-images.ubuntu.com/wsl/releases/24.04/current/ubuntu-noble-wsl-amd64-24.04lts.rootfs.tar.gz` | The URL for the Linux rootfs tarball used to provision the environment. |
| `devwsl2.defaultUser` | `developer` | The default non-root, passwordless-sudo user created inside the WSL2 instance. |
| `devwsl2.cacheDistros` | `true` | Whether to cache downloaded WSL2 rootfs images locally to speed up future provisioning. |
| `devwsl2.mountWorkspace` | `true` | Whether to automatically mount the Windows workspace directory inside the WSL2 instance. |

---

## How to Use This Extension

### 1. Prerequisites

* **Windows Subsystem for Linux (WSL2)** must be installed and enabled on your Windows machine.
* The official **Remote - WSL** VS Code extension. (DevWSL2 will prompt you to install this if you don't have it).

### 2. Provisioning Your Environment

Open your workspace in VS Code and open the Command Palette (`Ctrl+Shift+P`):

Run **`DevWSL2: Provision WSL2 Development Environment`**. The command will automatically download a clean Linux RootFS, import a dedicated WSL2 distribution specifically for your workspace, and configure your default user and systemd.

### 3. Open and Develop

Once provisioned, run **`DevWSL2: Open in WSL`**. VS Code will reload and connect directly to your dedicated WSL2 environment.

### 4. Automated Build & Deploy Tasks

The extension registers custom **VS Code tasks** to speed up your workflow. Access these via `Terminal -> Run Task...`:

* **`build-publish-dotnet`**: Automatically builds and publishes your ASP.NET Web/API projects.
* **`deploy-k8s`**: Applies your local Kubernetes manifests (to Minikube/k3d).
* **`create-k3d-cluster`**: Provisions a local k3d cluster.
* **`docker-compose-up` / `down`**: Quickly spins up or tears down local docker-compose environments.

*(Note: Need to connect to a service running on your distro from Windows? Use the **`DevWSL2: Get WSL2 IP Address`** command).*

### 4. Teardown WSL2 Environment

In case you may have done unnecessary modifications to your environment, you can always start a fresh by running `DevWSL2: Unregister WSL2 Development Environment`  command. Run `DevWSL2: Provision WSL2 Development Environment` command to recreate WSL2 environment afresh.

---

### Toolchain Automation

Jumpstart your development by running `DevWSL2: Copy Toolchain Baseline Scripts`. This command injects a `.wsl2-scripts` folder into your workspace root containing production-ready logic for Docker, Kubernetes, and .NET orchestration.

To customize your setup, simply edit `install-toolchain.sh` file inside the .wsl2-scripts/ directory. DevWSL2 automatically detects and executes this script during provisioning, ensuring that all necessary toolchains are installed and configured natively within your WSL2 instance.

<details>
<summary><b>1. install-toolchain.sh (The Orchestrator)</b></summary>

```bash
#!/bin/bash
set -e # Stop immediately if any command fails

# 1. Get the directory where this script actually lives
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" &> /dev/null && pwd)"

# 2. Dynamically extract the configured user from wsl.conf
TARGET_USER=$(grep -oP '(?<=default=).*' /etc/wsl.conf | tr -d '\r')
TARGET_USER=${TARGET_USER:-developer}

echo ">>> Starting toolchain bootstrap for user: $TARGET_USER"

echo ">>> Executing gitSetup.sh..."
bash "$SCRIPT_DIR/gitSetup.sh" "$TARGET_USER"

echo ">>> Executing dotnetSetup.sh..."
bash "$SCRIPT_DIR/dotnetSetup.sh" "$TARGET_USER"

echo ">>> Executing dockerSetup.sh..."
bash "$SCRIPT_DIR/dockerSetup.sh" "$TARGET_USER"

echo ">>> Executing k3dSetup.sh..."
bash "$SCRIPT_DIR/k3dSetup.sh" "$TARGET_USER"

echo ">>> Executing k9sSetup.sh..."
bash "$SCRIPT_DIR/k9sSetup.sh"

echo ">>> Toolchain bootstrap successfully completed!"
```

</details>

<details>
<summary><b>2. gitSetup.sh ( Git )</b></summary>

```bash
#!/bin/bash
TARGET_USER=${1:-developer}

echo -e "\n---> Configuring Git..."

# Ensure git is installed
apt-get install -y git

# Apply configurations directly to the developer user
sudo -u "$TARGET_USER" git config --global user.name "Jagdish Boricha"
sudo -u "$TARGET_USER" git config --global user.email "jagdish.boricha@outlook.com"

# Prevent Windows/Linux line-ending conflicts
sudo -u "$TARGET_USER" git config --global core.autocrlf input

echo "****** Git setup complete ******"
```

</details>

<details>
<summary><b>3. dotnetSetup.sh (.NET 8 SDK)</b></summary>

```bash
#!/bin/bash
export DEBIAN_FRONTEND=noninteractive
TARGET_USER=${1:-developer}
echo -e "\n---> [1/2] Installing .NET SDK..."
apt-get update -y
apt-get install -y dotnet-sdk-8.0

echo -e "\n---> [2/2] Generating ASP.NET Core dev certificates..."
sudo -u "$TARGET_USER" dotnet dev-certs https
echo "****** Dotnet setup complete ******"
```

</details>

<details>
<summary><b>4. dockerSetup.sh (Docker Engine)</b></summary>

```bash
#!/bin/bash
export DEBIAN_FRONTEND=noninteractive
TARGET_USER=${1:-developer}

echo -e "\n---> [1/8] Ensure WSL is configured for system..."
if [ ! -f /etc/wsl.conf ] || ! grep -q "systemd=true" /etc/wsl.conf; then
    echo -e "[boot]\nsystemd=true" >> /etc/wsl.conf
fi

echo -e "\n---> [2/8] Cleanup conflicting or older package..."
apt-get update -y
apt-get remove -y docker.io docker-doc docker-compose docker-compose-v2 podman-docker containerd runc

echo -e "\n---> [3/8] Install prerequisite..."
apt-get install -y ca-certificates curl gnupg

echo -e "\n---> [4/8] Provision secure keyring and download Docker official GPG ke."
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc

echo -e "\n---> [5/8] Inject the official Docker repository source..."
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | tee /etc/apt/sources.list.d/docker.list > /dev/null

echo -e "\n---> [6/8] Install Docker Engine and Plugin..."
apt-get update -y
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

echo -e "\n---> [7/8] Setup User Permission for $TARGET_USER..."
groupadd -f docker
if id "developer" &>/dev/null; then
    usermod -aG docker "$TARGET_USER"
fi

echo -e "\n---> [8/8] Start/Enable Docker..."
if ps -p 1 -o comm= | grep -q systemd; then
    systemctl enable docker
    systemctl start docker
else
    echo "Warning: systemd is not active. Docker will start automatically after the next 'wsl --terminate'."
fi
echo "****** Docker setup complete ******"
```

</details>

<details>
<summary><b>5. k3dSetup.sh (Lightweight Kubernetes)</b></summary>

```bash
#!/bin/bash
TARGET_USER=${1:-developer}
echo -e "\n---> [1/3]. Downloading kubectl..."
K8S_VERSION=$(curl -L -s https://dl.k8s.io/release/stable.txt)
curl -LO "https://dl.k8s.io/release/${K8S_VERSION}/bin/linux/amd64/kubectl"
install -o root -g root -m 0755 kubectl /usr/local/bin/kubectl
rm kubectl

echo -e "\n---> [2/3]. Downloading k3d"
curl -s https://raw.githubusercontent.com/k3d-io/k3d/main/install.sh | bash

echo -e "\n---> [3/3]. Verifying Docker Status..."
if systemctl is-active --quiet docker; then
    echo "Docker is running. You can now create your cluster using your k3d.yml file!"
else
    echo "------------------------------------------------------------"
    echo "NOTICE: Docker daemon is not yet running."
    echo "This is expected on the first provision because WSL needs a restart."
    echo "Your k3d toolchain is installed and ready for use."
    echo "------------------------------------------------------------"
fi
echo "****** k3d setup complete ******"
```

</details>

<details>
<summary><b>6. k9sSetup.sh ( (Kubernetes CLI UI) )</b></summary>

```bash
#!/bin/bash
echo -e "\n---> Installing K9s (Kubernetes CLI UI)..."

# Fetch the latest version tag from GitHub API
K9S_VERSION=$(curl -s https://api.github.com/repos/derailed/k9s/releases/latest | grep '"tag_name":' | sed -E 's/.*"([^"]+)".*/\1/')

# Download and extract the binary
curl -LO "https://github.com/derailed/k9s/releases/download/${K9S_VERSION}/k9s_Linux_amd64.tar.gz"
tar -zxvf k9s_Linux_amd64.tar.gz > /dev/null

# Install to a global path and cleanup
install -m 755 k9s /usr/local/bin/
rm -rf k9s k9s_Linux_amd64.tar.gz README.md LICENSE

echo "****** K9s setup complete ******"
```

</details>

<details>
<summary><b>7. minikubeSetup.sh ( Minikube - Kubernetes on WSL2 )</b></summary>

```bash
#!/bin/bash
#!/bin/bash
TARGET_USER=${1:-developer}

echo -e "\n---> [1/4] Install Minikube..."
echo "Downloading Minikube..."
curl -LO https://storage.googleapis.com/minikube/releases/latest/minikube_latest_amd64.deb
dpkg -i minikube_latest_amd64.deb
rm minikube_latest_amd64.deb

echo -e "\n---> [2/4] Install kubectl..."
echo "Downloading kubectl..."
K8S_VERSION=$(curl -L -s https://dl.k8s.io/release/stable.txt)
curl -LO "https://dl.k8s.io/release/${K8S_VERSION}/bin/linux/amd64/kubectl"
install -o root -g root -m 0755 kubectl /usr/local/bin/kubectl
rm kubectl

echo -e "\n---> [3/4] Configure Minikube for the 'developer' user..."
# We use 'sudo -u' instead of 'su -' for better compatibility in scripts
sudo -u developer minikube config set driver docker

echo -e "\n---> [4/4] Check if Docker is running before attempting start..."
if systemctl is-active --quiet docker; then
    echo "Docker is running. Starting Minikube..."
    sudo -u "$TARGET_USER" minikube start
else
    echo "------------------------------------------------------------"
    echo "NOTICE: Docker daemon is not yet running."
    echo "This is expected on the first provision because WSL needs a restart."
    echo "Minikube will be ready to start after you restart this WSL instance."
    echo "------------------------------------------------------------"
fi
echo "****** Minikube setup complete ******"
```

</details>
*(Alternatively, in install-toolchain.sh you can swap `k3dSetup.sh` for `minikubeSetup.sh` if your team prefers Minikube).*

## How to Contribute

Contributions, issues, and feature requests are highly welcome!

### Local Development Setup

1. Fork and clone the repository.
2. Run `npm install` to install dependencies.
3. Open the project in VS Code.
4. Press `F5` to launch a new Extension Development Host window in debug mode.
5. For troubleshooting reefer to [microservice developer cheat-sheet](.\cheet-sheet.md]).

### Submitting a Pull Request

* The codebase is written in **TypeScript** and bundled using **esbuild**.
* Core logic is separated into dedicated managers and bridged by `wslBridge.ts`.
* Run `npm run compile` and `npm run lint` before opening a PR.
* Commit your changes with descriptive messages and open a PR against the `main` branch.
