#!/usr/bin/env node

/**
 * Run Balanced AI Tests
 * Execute multiple balanced AI vs AI games for statistical analysis
 */

const { spawn } = require('child_process');
const fs = require('fs');

class BalancedTestRunner {
    constructor(options = {}) {
        this.options = {
            games: options.games || 100,
            parallel: options.parallel || 10,
            maxTurns: options.maxTurns || 5000,
            ...options
        };

        this.results = [];
        this.gamesCompleted = 0;
        this.gamesRunning = 0;
        this.startTime = Date.now();
    }

    async run() {
        console.log('🎮 Running Balanced AI Tests');
        console.log('============================');
        console.log(`Total games: ${this.options.games}`);
        console.log(`Parallel execution: ${this.options.parallel}`);
        console.log(`Max turns per game: ${this.options.maxTurns}`);
        console.log(`\nStarting simulations...\n`);

        const promises = [];
        for (let i = 0; i < this.options.games; i++) {
            if (this.gamesRunning >= this.options.parallel) {
                await this.waitForSlot();
            }
            promises.push(this.runSingleGame(i + 1));
        }

        await Promise.all(promises);
        this.analyzeResults();
    }

    waitForSlot() {
        return new Promise((resolve) => {
            const interval = setInterval(() => {
                if (this.gamesRunning < this.options.parallel) {
                    clearInterval(interval);
                    resolve();
                }
            }, 50);
        });
    }

    runSingleGame(gameNum) {
        return new Promise((resolve) => {
            this.gamesRunning++;
            const startTime = Date.now();

            const child = spawn('node', [
                'balanced-ai-battle.js',
                '-t', this.options.maxTurns.toString()
            ], { stdio: 'pipe' });

            let output = '';

            child.stdout.on('data', (data) => {
                output += data.toString();
            });

            child.stderr.on('data', (data) => {
                console.error(`Game ${gameNum} error:`, data.toString());
            });

            child.on('close', (code) => {
                const duration = (Date.now() - startTime) / 1000;

                // Parse JSON results from output
                let result = {
                    winner: 'Unknown',
                    turns: 0,
                    team1Score: 0,
                    team2Score: 0
                };

                // Look for the JSON_RESULT line
                const jsonMatch = output.match(/JSON_RESULT:(.+)/);
                if (jsonMatch) {
                    try {
                        const parsed = JSON.parse(jsonMatch[1]);
                        result = parsed;
                    } catch (e) {
                        console.error(`Failed to parse JSON for game ${gameNum}:`, e);
                    }
                }

                this.results.push({
                    game: gameNum,
                    winner: result.winner,
                    turns: result.turns,
                    team1Score: result.team1Score,
                    team2Score: result.team2Score,
                    duration: duration
                });

                this.gamesRunning--;
                this.gamesCompleted++;

                // Show progress
                if (this.gamesCompleted % 10 === 0) {
                    const progress = Math.floor((this.gamesCompleted / this.options.games) * 100);
                    console.log(`Progress: ${progress}% (${this.gamesCompleted}/${this.options.games} games)`);
                }

                resolve();
            });

            child.on('error', (err) => {
                console.error(`Failed to start game ${gameNum}:`, err);
                this.gamesRunning--;
                resolve();
            });
        });
    }

    analyzeResults() {
        const totalDuration = (Date.now() - this.startTime) / 1000;

        // Calculate statistics
        const stats = {
            team1Wins: 0,
            team2Wins: 0,
            draws: 0,
            avgTurns: 0,
            avgTeam1Score: 0,
            avgTeam2Score: 0,
            avgDuration: 0,
            shortestGame: Infinity,
            longestGame: 0
        };

        for (const result of this.results) {
            if (result.winner === 'Team 1') stats.team1Wins++;
            else if (result.winner === 'Team 2') stats.team2Wins++;
            else stats.draws++;

            stats.avgTurns += result.turns;
            stats.avgTeam1Score += result.team1Score;
            stats.avgTeam2Score += result.team2Score;
            stats.avgDuration += result.duration;

            stats.shortestGame = Math.min(stats.shortestGame, result.turns);
            stats.longestGame = Math.max(stats.longestGame, result.turns);
        }

        const numGames = this.results.length;
        stats.avgTurns /= numGames;
        stats.avgTeam1Score /= numGames;
        stats.avgTeam2Score /= numGames;
        stats.avgDuration /= numGames;

        // Display results
        console.log('\n' + '='.repeat(50));
        console.log('📊 FINAL RESULTS');
        console.log('='.repeat(50));
        console.log(`\n📈 Statistics Overview:`);
        console.log(`  Total games played: ${numGames}`);
        console.log(`  Total time: ${totalDuration.toFixed(1)}s`);
        console.log(`  Average game time: ${stats.avgDuration.toFixed(2)}s`);

        console.log(`\n🏆 Win Distribution:`);
        console.log(`  Team 1 victories: ${stats.team1Wins} (${(stats.team1Wins/numGames*100).toFixed(1)}%)`);
        console.log(`  Team 2 victories: ${stats.team2Wins} (${(stats.team2Wins/numGames*100).toFixed(1)}%)`);
        console.log(`  Draws: ${stats.draws} (${(stats.draws/numGames*100).toFixed(1)}%)`);

        // Calculate balance metrics
        const winRateDiff = Math.abs(stats.team1Wins - stats.team2Wins) / numGames * 100;
        const scoreDiff = Math.abs(stats.avgTeam1Score - stats.avgTeam2Score);
        const scoreRatio = Math.min(stats.avgTeam1Score, stats.avgTeam2Score) /
                          Math.max(stats.avgTeam1Score, stats.avgTeam2Score);

        console.log(`\n⚖️ Balance Metrics:`);
        console.log(`  Win rate difference: ${winRateDiff.toFixed(1)}%`);
        console.log(`  Average score difference: ${scoreDiff.toFixed(1)}`);
        console.log(`  Score ratio: ${scoreRatio.toFixed(3)}`);

        // Provide balance assessment
        let balanceGrade = '';
        if (winRateDiff < 5 && scoreRatio > 0.9) {
            balanceGrade = '🌟 EXCELLENT - Near perfect balance';
        } else if (winRateDiff < 10 && scoreRatio > 0.8) {
            balanceGrade = '✅ GOOD - Well balanced';
        } else if (winRateDiff < 15 && scoreRatio > 0.7) {
            balanceGrade = '⚠️ FAIR - Minor imbalance';
        } else {
            balanceGrade = '❌ POOR - Significant imbalance';
        }

        console.log(`  Overall Balance: ${balanceGrade}`);

        console.log(`\n⏱️ Game Duration:`);
        console.log(`  Average length: ${stats.avgTurns.toFixed(0)} turns`);
        console.log(`  Shortest game: ${stats.shortestGame} turns`);
        console.log(`  Longest game: ${stats.longestGame} turns`);

        console.log(`\n💯 Average Final Scores:`);
        console.log(`  Team 1: ${stats.avgTeam1Score.toFixed(1)}`);
        console.log(`  Team 2: ${stats.avgTeam2Score.toFixed(1)}`);

        // Distribution analysis
        const turnBuckets = {};
        for (const result of this.results) {
            const bucket = Math.floor(result.turns / 500) * 500;
            turnBuckets[bucket] = (turnBuckets[bucket] || 0) + 1;
        }

        console.log(`\n📊 Game Length Distribution:`);
        const sortedBuckets = Object.keys(turnBuckets).sort((a, b) => a - b);
        for (const bucket of sortedBuckets) {
            const count = turnBuckets[bucket];
            const percentage = (count / numGames * 100).toFixed(1);
            const bar = '█'.repeat(Math.floor(count / numGames * 50));
            console.log(`  ${bucket}-${parseInt(bucket)+499} turns: ${bar} ${count} games (${percentage}%)`);
        }

        // Save detailed results
        const timestamp = new Date().toISOString().replace(/:/g, '-').slice(0, -5);
        const filename = `balanced-test-results-${timestamp}.json`;

        const reportData = {
            metadata: {
                totalGames: numGames,
                maxTurnsPerGame: this.options.maxTurns,
                parallelExecution: this.options.parallel,
                totalDuration: totalDuration,
                timestamp: new Date().toISOString()
            },
            statistics: stats,
            balanceAssessment: {
                grade: balanceGrade,
                winRateDifference: winRateDiff,
                scoreRatio: scoreRatio
            },
            games: this.results
        };

        fs.writeFileSync(filename, JSON.stringify(reportData, null, 2));
        console.log(`\n💾 Detailed results saved to: ${filename}`);

        // Recommendations
        console.log(`\n🔧 Recommendations:`);
        if (winRateDiff < 10 && scoreRatio > 0.8) {
            console.log(`  ✓ Game balance is good`);
            console.log(`  ✓ Both teams have equal chances of victory`);
        } else {
            const strongerTeam = stats.team1Wins > stats.team2Wins ? 'Team 1' : 'Team 2';
            console.log(`  • ${strongerTeam} shows slight advantage`);
            console.log(`  • Consider reviewing spawn positions or resource distribution`);
        }

        if (stats.avgTurns > 4000) {
            console.log(`  • Games are running long - consider increasing unit damage`);
        } else if (stats.avgTurns < 1000) {
            console.log(`  • Games are ending quickly - consider reducing unit damage`);
        }

        if (stats.draws > numGames * 0.3) {
            console.log(`  • High draw rate - consider adding victory conditions or time pressure`);
        }

        console.log('\n' + '='.repeat(50));
        console.log('Test run complete!');
    }
}

// Parse arguments
const args = process.argv.slice(2);
const options = {};

for (let i = 0; i < args.length; i++) {
    switch(args[i]) {
        case '--games':
        case '-g':
            options.games = parseInt(args[++i]);
            break;
        case '--parallel':
        case '-p':
            options.parallel = parseInt(args[++i]);
            break;
        case '--turns':
        case '-t':
            options.maxTurns = parseInt(args[++i]);
            break;
        case '--help':
        case '-h':
            console.log('Usage: node run-balanced-tests.js [options]');
            console.log('Options:');
            console.log('  -g, --games <n>     Number of games to run (default: 100)');
            console.log('  -p, --parallel <n>  Parallel execution limit (default: 10)');
            console.log('  -t, --turns <n>     Max turns per game (default: 5000)');
            console.log('  -h, --help          Show this help');
            console.log('\nExamples:');
            console.log('  node run-balanced-tests.js -g 100 -t 3000');
            console.log('  node run-balanced-tests.js -g 500 -p 20');
            process.exit(0);
    }
}

// Run tests
const runner = new BalancedTestRunner(options);
runner.run().catch(console.error);