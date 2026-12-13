#!/usr/bin/env bash
# Cross-compile a portable .NET Framework 4.8 Windows application with Mono.
set -euo pipefail
cd "$(dirname "$0")/.."
node bundle.mjs
sdk=1.0.4370.26
package=build/webview2-$sdk.zip
if [[ ! -e "$package" ]]; then
  curl -fsSL "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$sdk/microsoft.web.webview2.$sdk.nupkg" -o "$package"
fi
echo "1c0dacac84b70109b3fd42f90c53a0ba942abc3a87590d7a4e0ccd86e4a06cf4  $package" | sha256sum --check
out=$(mktemp -d "$PWD/build/windows-XXXXXXXX")
unzip -qj "$package" 'lib/net462/Microsoft.Web.WebView2.Core.dll' 'lib/net462/Microsoft.Web.WebView2.WinForms.dll' 'runtimes/win-x64/native/WebView2Loader.dll' -d "$out"
for file in LICENSE NOTICE; do unzip -p "$package" "$file.txt" > "$out/WebView2-$file.txt"; done
cp build/assets/*.txt windows/Readme.txt "$out/"
mcs -target:winexe -platform:x64 -optimize+ -win32icon:windows/SuperBench.ico \
  -resource:build/assets/index.html,App.html -r:System.Runtime.Serialization \
  -r:System.Windows.Forms -r:System.Management -r:System.Drawing \
  -r:"$out/Microsoft.Web.WebView2.Core.dll" -r:"$out/Microsoft.Web.WebView2.WinForms.dll" \
  -out:"$out/SuperBench.exe" windows/SuperBench.cs
(cd "$out"; zip -q package.zip ./*.exe ./*.dll ./*.txt)
mv "$out/package.zip" build/SuperBench-Windows11-x64.zip
