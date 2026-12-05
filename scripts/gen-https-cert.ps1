# Generate a LOCAL CA + HTTPS server cert for Cashier POS (mkcert-style)
# The CA must be installed on your PHONE once, then the server cert is trusted.
# Usage (run as normal user is fine):
#   powershell -ExecutionPolicy Bypass -File scripts\gen-https-cert.ps1
# After running: install certs\ca-cert.pem on your phone (see instructions at the end).

$ErrorActionPreference = 'SilentlyContinue'
$openssl = @(
    'C:\Program Files\Git\usr\bin\openssl.exe',
    'C:\Program Files\Git\mingw64\bin\openssl.exe'
) | Where-Object { Test-Path $_ } | Select-Object -First 1

if (-not $openssl) {
    Write-Host 'Could not find openssl. Install Git for Windows.' -ForegroundColor Red
    exit 1
}

$certsDir = Join-Path (Get-Location) 'certs'
if (-not (Test-Path $certsDir)) { New-Item -ItemType Directory -Path $certsDir | Out-Null }

$ip = (Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object { $_.IPAddress -notmatch '^127\.' -and $_.IPAddress -notmatch '^169\.254\.' } |
    Select-Object -First 1 -ExpandProperty IPAddress)
if (-not $ip) { $ip = '127.0.0.1' }
Write-Host "LAN IP in cert: $ip"

Push-Location $certsDir
try {
    # 1) Local CA (only needed to be installed on the phone/PC once)
    if (-not (Test-Path ca-key.pem) -or -not (Test-Path ca-cert.pem )) {
        & $openssl genrsa -out ca-key.pem 2048 2>$null
        & $openssl req -x509 -new -key ca-key.pem -sha256 -days 3650 `
            -subj '/CN=Cashier POS Local CA/O=CashierPOS' `
            -addext 'keyUsage=critical,keyCertSign,cRLSign' `
            -out ca-cert.pem 2>$null
        Write-Host 'CA created.'
    } else {
        Write-Host 'CA exists, reusing it.'
    }

    # 2) Server key + csr
    & $openssl genrsa -out key.pem 2048 2>$null
    & $openssl req -new -key key.pem -subj "/CN=$ip/O=CashierPOS" -out server.csr 2>$null

    # 3) SAN + usage extensions file
    $ext = "subjectAltName=DNS:localhost,IP:127.0.0.1,IP:$ip`n"
    $ext += "basicConstraints=CA:FALSE`n"
    $ext += "extendedKeyUsage=serverAuth`n"
    $ext += "keyUsage=digitalSignature,keyEncipherment`n"
    Set-Content -Path ext.cnf -Value $ext -Encoding Ascii

    # 4) Sign server cert with the CA
    & $openssl x509 -req -in server.csr -CA ca-cert.pem -CAkey ca-key.pem `
        -CAcreateserial -days 825 -sha256 -extfile ext.cnf -out cert.pem 2>$null

    Remove-Item server.csr, ext.cnf -ErrorAction SilentlyContinue

    # Also store a .crt copy (Android opens .crt more reliably than .pem)
    Copy-Item ca-cert.pem ca-cert.crt -Force

    Write-Host ''
    Write-Host 'Files in certs/:'
    Write-Host '  - ca-cert.pem / ca-cert.crt  <- INSTALL THIS ON YOUR PHONE (as CA)'
    Write-Host '  - cert.pem     <- server cert (trusted by the CA)'
    Write-Host '  - key.pem      <- server private key'
    Write-Host ''

    # 4b) Quick self-check of the chain
    & $openssl verify -CAfile ca-cert.pem cert.pem 2>$null | ForEach-Object { Write-Host "verify: $_" }

    Write-Host ''
    Write-Host '== HOW TO TRUST THE CA ON YOUR PHONE ==' -ForegroundColor Cyan
    Write-Host '1. Send certs\ca-cert.pem to your phone (WhatsApp to yourself / email / USB).' -ForegroundColor Yellow
    Write-Host '2. Open the .pem file on the phone -> Android will offer "Install certificate".' -ForegroundColor Yellow
    Write-Host '   (If it does not, rename to ca-cert.crt and open again.)' -ForegroundColor Yellow
    Write-Host '3. Choose "CA certificate" and name it e.g. CashierLocalCA.' -ForegroundColor Yellow
    Write-Host '4. Then open https://' + $ip + ':3443 - no more certificate error, camera works.' -ForegroundColor Green
}
finally {
    Pop-Location
}