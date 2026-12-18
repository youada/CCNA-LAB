# Regenere js/solutions.js a partir des fichiers solution/*.txt du depot.
# Usage :  powershell -ExecutionPolicy Bypass -File .\build-solutions.ps1
$root = Split-Path -Parent $PSScriptRoot
$out = Join-Path $PSScriptRoot 'js\solutions.js'
$map = [ordered]@{}
Get-ChildItem -Path $root -Recurse -File -Include *.txt |
  Where-Object { $_.FullName -match '\\solution\\' } |
  Sort-Object FullName |
  ForEach-Object {
    $rel = $_.FullName.Substring($root.Length + 1) -replace '\\', '/'
    $map[$rel] = [System.IO.File]::ReadAllText($_.FullName, [System.Text.Encoding]::UTF8)
  }
$json = $map | ConvertTo-Json -Depth 3 -Compress
$js = "/* Fichier genere par build-solutions.ps1 - ne pas modifier a la main */`n'use strict';`nconst SOLUTIONS = " + $json + ";`n"
[System.IO.File]::WriteAllText($out, $js, (New-Object System.Text.UTF8Encoding($false)))
Write-Output ("{0} fichiers exportes vers {1}" -f $map.Count, $out)
