$ErrorActionPreference = 'Stop'
$projectRoot = [System.IO.Path]::GetFullPath($PSScriptRoot)
$port = 8765
$rootPrefix = $projectRoot.TrimEnd([System.IO.Path]::DirectorySeparatorChar) + [System.IO.Path]::DirectorySeparatorChar

if (-not (Test-Path -LiteralPath (Join-Path $projectRoot 'index.html') -PathType Leaf)) {
  throw "Planner file not found in: $projectRoot"
}

$contentTypes = @{
  '.html' = 'text/html; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.js'   = 'text/javascript; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'
  '.svg'  = 'image/svg+xml'
  '.png'  = 'image/png'
  '.jpg'  = 'image/jpeg'
  '.jpeg' = 'image/jpeg'
  '.webp' = 'image/webp'
  '.gif'  = 'image/gif'
  '.ico'  = 'image/x-icon'
  '.mp3'  = 'audio/mpeg'
  '.wav'  = 'audio/wav'
  '.mp4'  = 'video/mp4'
  '.webm' = 'video/webm'
  '.mov'  = 'video/quicktime'
}

$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $port)
try {
  $listener.Start()
  $url = "http://127.0.0.1:$port/"
  Write-Host "STRAW Planner is running at $url" -ForegroundColor Cyan
  Write-Host 'Keep this window open while using the planner. Press Ctrl+C to stop.'
  Start-Process $url

  while ($true) {
    $client = $listener.AcceptTcpClient()
    try {
      $stream = $client.GetStream()
      $reader = [System.IO.StreamReader]::new($stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)
      $requestLine = $reader.ReadLine()
      if (-not $requestLine) { continue }

      while ($true) {
        $headerLine = $reader.ReadLine()
        if ($null -eq $headerLine -or $headerLine -eq '') { break }
      }
      $parts = $requestLine -split ' ', 3
      $method = if ($parts.Length -ge 1) { $parts[0] } else { '' }
      $target = if ($parts.Length -ge 2) { ($parts[1] -split '\?', 2)[0] } else { '' }
      $status = '200 OK'
      $body = [byte[]]::new(0)
      $contentType = 'text/plain; charset=utf-8'

      if ($method -ne 'GET' -and $method -ne 'HEAD') {
        $status = '405 Method Not Allowed'
        $body = [System.Text.Encoding]::UTF8.GetBytes('Method not allowed')
      } else {
        try {
          $relativePath = [System.Uri]::UnescapeDataString($target.TrimStart('/').Replace('/', [System.IO.Path]::DirectorySeparatorChar))
          if ([string]::IsNullOrWhiteSpace($relativePath)) { $relativePath = 'index.html' }
          $filePath = [System.IO.Path]::GetFullPath((Join-Path $projectRoot $relativePath))
          $isAppFile = $relativePath -eq 'index.html' -or $relativePath -match '^assets[\\/][^\\/]+$'

          if (-not $isAppFile -or -not $filePath.StartsWith($rootPrefix, [System.StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path -LiteralPath $filePath -PathType Leaf)) {
            $status = '404 Not Found'
            $body = [System.Text.Encoding]::UTF8.GetBytes('Not found')
          } else {
            $extension = [System.IO.Path]::GetExtension($filePath).ToLowerInvariant()
            if ($contentTypes.ContainsKey($extension)) { $contentType = $contentTypes[$extension] }
            if ($method -eq 'GET') { $body = [System.IO.File]::ReadAllBytes($filePath) }
          }
        } catch {
          $status = '400 Bad Request'
          $body = [System.Text.Encoding]::UTF8.GetBytes('Bad request')
        }
      }

      $responseLength = $body.Length
      if ($method -eq 'HEAD' -and $status -eq '200 OK') { $responseLength = (Get-Item -LiteralPath $filePath).Length }
      $headers = "HTTP/1.1 $status`r`nContent-Type: $contentType`r`nContent-Length: $responseLength`r`nX-Content-Type-Options: nosniff`r`nReferrer-Policy: origin`r`nConnection: close`r`n`r`n"
      $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($headers)
      $stream.Write($headerBytes, 0, $headerBytes.Length)
      if ($method -ne 'HEAD' -and $body.Length -gt 0) { $stream.Write($body, 0, $body.Length) }
      $stream.Flush()
    } catch {
      Write-Warning "Local browser request failed: $($_.Exception.Message)"
    } finally {
      $client.Dispose()
    }
  }
} finally {
  $listener.Stop()
}
