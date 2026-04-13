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