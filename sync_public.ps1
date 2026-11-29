$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$pub = Join-Path $root 'public'
if (!(Test-Path $pub)) { New-Item -ItemType Directory -Path $pub | Out-Null }

$patterns = @('index.html', 'manifest.json', 'sw.js', '*.js', '*.css', 'favicon*', 'apple-touch-icon.png')
$excluded = @('worker.js')

$copied = 0
foreach ($pat in $patterns) {
    Get-ChildItem -Path $root -Filter $pat -File | ForEach-Object {
        if ($excluded -contains $_.Name) { return }
        $dest = Join-Path $pub $_.Name
        Copy-Item -Path $_.FullName -Destination $dest -Force
        $h1 = (Get-FileHash $_.FullName).Hash
        $h2 = (Get-FileHash $dest).Hash
        if ($h1 -ne $h2) { throw "Hash mismatch for $($_.Name)" }
        $copied++
    }
}
Write-Host "Synced and verified $copied web assets to public/ successfully." -ForegroundColor Green
