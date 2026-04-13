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