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