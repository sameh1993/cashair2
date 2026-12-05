# Enable LAN access to Cashier POS (HTTP 3000 + HTTPS 3443)
# RUN AS ADMINISTRATOR:
#   Right-click PowerShell -> "Run as administrator" then:
#   powershell -ExecutionPolicy Bypass -File scripts\enable-lan.ps1

$ErrorActionPreference = 'SilentlyContinue'

Write-Host 'Adding firewall rules for Cashier POS...'
netsh advfirewall firewall delete rule name="Cashier POS Web 3000" > $null 2>&1
netsh advfirewall firewall delete rule name="Cashier POS HTTPS 3443" > $null 2>&1
netsh advfirewall firewall delete rule name="Cashier POS Printer 9111" > $null 2>&1
netsh advfirewall firewall delete rule name="Cashier POS Printer HTTPS 9112" > $null 2>&1
netsh advfirewall firewall add rule name="Cashier POS Web 3000" dir=in action=allow protocol=TCP localport=3000 profile=private
netsh advfirewall firewall add rule name="Cashier POS HTTPS 3443" dir=in action=allow protocol=TCP localport=3443 profile=private
netsh advfirewall firewall add rule name="Cashier POS Printer 9111" dir=in action=allow protocol=TCP localport=9111 profile=private
netsh advfirewall firewall add rule name="Cashier POS Printer HTTPS 9112" dir=in action=allow protocol=TCP localport=9112 profile=private

Write-Host ''
Write-Host "Done. Verify rules:"
netsh advfirewall firewall show rule name="Cashier POS Web 3000"
netsh advfirewall firewall show rule name="Cashier POS HTTPS 3443"
netsh advfirewall firewall show rule name="Cashier POS Printer 9111"
netsh advfirewall firewall show rule name="Cashier POS Printer HTTPS 9112"
Write-Host ''
Write-Host 'From your phone, open:'
$ip = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notmatch '^127\.' -and $_.IPAddress -notmatch '^169\.254\.' } | Select-Object -First 1 -ExpandProperty IPAddress)
Write-Host "  http://$ip`:3000   (test HTTP)"
Write-Host "  https://$ip`:3443  (camera needs this)"
Write-Host ''
Write-Host 'On Android Chrome for HTTPS you will see a warning - tap Advanced > Proceed (unsafe).'