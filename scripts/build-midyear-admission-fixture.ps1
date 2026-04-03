param(
  [Parameter(Mandatory = $true)]
  [string]$CsvPath,

  [string]$OutputPath = 'miniprogram/data/private/conference/admission-private.js'
)

$repoRoot = Split-Path -Parent $PSScriptRoot

function Resolve-RepoPath {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Path
  )

  if ([System.IO.Path]::IsPathRooted($Path)) {
    return $Path
  }

  return Join-Path $repoRoot $Path
}

function Normalize-Field {
  param(
    [object]$Value
  )

  return ([string]$Value).Trim()
}

function New-UnicodeString {
  param(
    [Parameter(Mandatory = $true)]
    [int[]]$CodePoints
  )

  return -join ($CodePoints | ForEach-Object { [char]$_ })
}

function Get-CsvField {
  param(
    [Parameter(Mandatory = $true)]
    [object]$Row,

    [Parameter(Mandatory = $true)]
    [string]$FieldName
  )

  if (-not $Row) {
    return ''
  }

  $property = $Row.PSObject.Properties[$FieldName]

  if (-not $property) {
    return ''
  }

  return Normalize-Field $property.Value
}

$columnNames = [ordered]@{
  name = New-UnicodeString -CodePoints @(0x59D3, 0x540D)
  phone = New-UnicodeString -CodePoints @(0x624B, 0x673A, 0x53F7)
  ticketType = New-UnicodeString -CodePoints @(0x7968, 0x79CD)
  seatNo = New-UnicodeString -CodePoints @(0x5EA7, 0x4F4D, 0x53F7)
  remark = New-UnicodeString -CodePoints @(0x5907, 0x6CE8)
}

$resolvedCsvPath = Resolve-RepoPath -Path $CsvPath
$resolvedOutputPath = Resolve-RepoPath -Path $OutputPath
$outputDirectory = Split-Path -Parent $resolvedOutputPath

if (-not (Test-Path -LiteralPath $outputDirectory)) {
  New-Item -ItemType Directory -Path $outputDirectory -Force | Out-Null
}

$records = @(Import-Csv -LiteralPath $resolvedCsvPath -Encoding UTF8 | ForEach-Object {
  $row = $_

  [ordered]@{
    name = Get-CsvField -Row $row -FieldName $columnNames.name
    phone = Get-CsvField -Row $row -FieldName $columnNames.phone
    ticketType = Get-CsvField -Row $row -FieldName $columnNames.ticketType
    seatNo = Get-CsvField -Row $row -FieldName $columnNames.seatNo
    remark = Get-CsvField -Row $row -FieldName $columnNames.remark
  }
})

$recordJson = @($records | ForEach-Object {
  $_ | ConvertTo-Json -Depth 10 -Compress
})

if ($recordJson.Count -eq 0) {
  $json = '[]'
} else {
  $json = '[' + ($recordJson -join ',') + ']'
}

$moduleContent = "module.exports = $json`n"

Set-Content -LiteralPath $resolvedOutputPath -Value $moduleContent -Encoding utf8
