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
