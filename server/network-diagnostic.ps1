$targets = @(
    @{Name="ReliefWeb"; Url="https://api.reliefweb.int/v2/jobs"},
    @{Name="Devex"; Url="https://www.devex.com"},
    @{Name="Impactpool"; Url="https://www.impactpool.org"},
    @{Name="GitHub"; Url="https://github.com"},
    @{Name="HTTP"; Url="http://example.com"},
    @{Name="HTTPS"; Url="https://example.com"}
)

$results = foreach ($target in $targets) {
    $uri = [uri]$target.Url
    $dns = "UNKNOWN"
    $tcp = $false
    $http = "NOT TESTED"
    $errorMessage = "None"
    $timer = [Diagnostics.Stopwatch]::StartNew()

    try {
        Resolve-DnsName $uri.Host -ErrorAction Stop | Out-Null
        $dns = "PASS"
    } catch {
        $dns = "FAIL"
        $errorMessage = "DNS: " + $_.Exception.Message
    }

    try {
        $tcp = Test-NetConnection $uri.Host -Port $uri.Port `
            -InformationLevel Quiet -WarningAction SilentlyContinue
    } catch {}

    try {
        $response = Invoke-WebRequest -Uri $target.Url `
            -UseBasicParsing -TimeoutSec 15
        $http = [string][int]$response.StatusCode
    } catch {
        if ($_.Exception.Response) {
            try {
                $http = [string][int]$_.Exception.Response.StatusCode
            } catch {
                $http = "HTTP ERROR"
            }
        } else {
            $http = "FAILED"
        }

        $errorMessage = $_.Exception.Message
    }

    $timer.Stop()

    $status = if ($dns -eq "FAIL") {
        "DNS ERROR"
    } elseif (-not $tcp) {
        "CONNECTION BLOCKED / UNREACHABLE"
    } elseif ($http -eq "FAILED") {
        "REQUEST FAILED"
    } elseif ($http -match "^[245]") {
        "SERVER RESPONDED"
    } else {
        "CHECK RESPONSE"
    }

    [pscustomobject]@{
        Service = $target.Name
        Status = $status
        DNS = $dns
        TCP = $tcp
        HTTP = $http
        Time = "$($timer.ElapsedMilliseconds) ms"
        Error = $errorMessage
    }
}

Write-Host "`n========== JOBBRIDGE NETWORK REPORT ==========" -ForegroundColor Cyan
$results | Format-Table Service, Status, DNS, TCP, HTTP, Time -AutoSize -Wrap

Write-Host "`n========== ERROR DETAILS ==========" -ForegroundColor Yellow
$results | Where-Object { $_.Status -ne "SERVER RESPONDED" } |
    Format-List Service, Status, Error

$reportPath = Join-Path $PWD "network-diagnostic-report.txt"
$results | Format-List | Out-File $reportPath -Encoding utf8

Write-Host "`nReport saved to: $reportPath" -ForegroundColor Green
