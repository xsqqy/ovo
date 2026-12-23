$ErrorActionPreference = 'Continue'
$lines = Get-Content 'D:\projects\ovo\index.html'
$found = @()
for ($i = 4298; $i -gt 3700; $i--) {
    if ($lines[$i] -match 'class="modal') { $found += ("{0}: {1}" -f ($i + 1), $lines[$i].Trim()) }
    if ($found.Count -ge 10) { break }
}
$found
