# 备份 DSH 会话记录（双击运行即可）
# 会把 ~/.dsh/sessions 和会话缓存按日期复制到本脚本所在目录的「会话备份\<日期>」下，保留最近 8 份。

$ErrorActionPreference = "Stop"
$root   = Join-Path $env:USERPROFILE ".dsh"
$dest   = Join-Path $PSScriptRoot "会话备份"
$stamp  = Get-Date -Format "yyyy-MM-dd_HHmmss"
$target = Join-Path $dest $stamp

New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item (Join-Path $root "sessions") $target -Recurse -Force
$cache = Join-Path $root "storages\session_projcache\sessions"
if (Test-Path $cache) {
    Copy-Item $cache $target -Recurse -Force
}
$size = (Get-ChildItem $target -Recurse -File | Measure-Object -Property Length -Sum)
Write-Host ("已备份到 {0}" -f $target)
Write-Host ("文件 {0} 个，共 {1:N1} MB" -f $size.Count, ($size.Sum / 1MB))

# 只保留最近 8 份
$all = Get-ChildItem $dest -Directory | Sort-Object Name -Descending
if ($all.Count -gt 8) {
    $all | Select-Object -Skip 8 | ForEach-Object {
        Remove-Item $_.FullName -Recurse -Force
        Write-Host ("已清理旧备份 {0}" -f $_.Name)
    }
}
