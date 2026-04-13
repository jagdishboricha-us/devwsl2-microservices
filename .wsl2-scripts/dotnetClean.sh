#!/bin/bash
sudo chown -R $USER:$USER .
find . -type d \( -name "obj" -o -name "bin" \) -exec rm -rf {} +