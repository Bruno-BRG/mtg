<#
.SYNOPSIS
Plays the bot benchmark across several JVM processes, then merges the results.

.DESCRIPTION
Forge keeps its game state in statics, so one JVM can only play one game at a time. This script starts one JVM per
shard. Each shard plays the games whose id modulo the shard count is its own, and writes results-shard-N.csv. When
every shard has finished, the merge step writes results.csv and summary.txt into target/bench.

.EXAMPLE
pwsh engine/scripts/bench-parallel.ps1 -Shards 8 -Games 100
#>
param(
    [int]$Shards = 8,
    [int]$Games = 100,
    [string]$Pairs = 'beginner:standard,casual:standard,advanced:standard,expert:standard',
    [int]$TimeoutSeconds = 900,
    [string]$Mvn = 'mvn',
    [string]$OutDir = 'target/bench',
    [switch]$BotSearch,
    [switch]$SkipCompile
)

$ErrorActionPreference = 'Stop'
$engine = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$out = Join-Path $engine $OutDir
$classpathFile = Join-Path $engine 'target/bench-cp.txt'
$mainClass = 'com.manaforge.engine.internal.BotBenchmarkTest'

if (-not $SkipCompile) {
    # The classpath file is written last by the engine module, which is last in the reactor.
    & $Mvn -B -ntp -pl engine -am test-compile dependency:build-classpath "-Dmdep.outputFile=$classpathFile" '-Dmdep.includeScope=test'
    if ($LASTEXITCODE -ne 0) { throw "Maven failed with exit code $LASTEXITCODE." }
}

$dependencies = (Get-Content $classpathFile -Raw).Trim()
$classpath = @(
    (Join-Path $engine 'target/test-classes'),
    (Join-Path $engine 'target/classes'),
    $dependencies
) -join ';'

New-Item -ItemType Directory -Force $out | Out-Null
Remove-Item (Join-Path $out 'results-shard-*.csv') -ErrorAction SilentlyContinue

$started = Get-Date
$processes = foreach ($shard in 0..($Shards - 1)) {
    Start-Process -FilePath 'java' -WorkingDirectory $engine -WindowStyle Hidden -PassThru `
        -ArgumentList @('-cp', $classpath, $mainClass, "shard=$shard", "shards=$Shards", "games=$Games",
            "pairs=$Pairs", "timeoutSeconds=$TimeoutSeconds", "dir=$out", "botSearch=$($BotSearch.IsPresent.ToString().ToLower())") `
        -RedirectStandardOutput (Join-Path $out "shard-$shard.log") `
        -RedirectStandardError (Join-Path $out "shard-$shard.err")
}
$processes | Wait-Process

$failed = @($processes | Where-Object { $_.ExitCode -ne 0 })
if ($failed.Count -gt 0) {
    throw "$($failed.Count) of $Shards shards failed. See the shard-N.err files in $out."
}

& java -cp $classpath $mainClass 'mode=merge' "dir=$out"
if ($LASTEXITCODE -ne 0) { throw 'Merging the shard results failed.' }

$minutes = [math]::Round(((Get-Date) - $started).TotalMinutes, 1)
Write-Host "Finished $Games games per pairing across $Shards processes in $minutes minutes. Summary: $(Join-Path $out 'summary.txt')"
