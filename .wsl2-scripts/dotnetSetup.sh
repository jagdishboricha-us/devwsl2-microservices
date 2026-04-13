#!/bin/bash
export DEBIAN_FRONTEND=noninteractive
TARGET_USER=${1:-developer}
echo -e "\n---> [1/2] Installing .NET SDK..."
apt-get update -y
apt-get install -y dotnet-sdk-8.0

echo -e "\n---> [2/2] Generating ASP.NET Core dev certificates..."
sudo -u "$TARGET_USER" dotnet dev-certs https
echo "****** Dotnet setup complete ******"