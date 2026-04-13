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