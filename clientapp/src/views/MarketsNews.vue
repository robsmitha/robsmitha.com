<!-- Markets › News & filings (docs/investments-plan.md, phase 3; docs/investments-data-plan.md, Phase 7): headlines
     from the last 3 days about what is held or watched, with the phrases that hide some, and every held and
     watched stock's 8-Ks from the SEC. Each part loads itself. Declared in router/index.ts at /markets/news, not
     under pages/, so pages/markets.vue doesn't become a parent route. -->
<template>
    <MoneyPage title="News & filings" sub="Headlines and SEC filings about what you hold and watch.">
        <div class="cols">
            <section class="panel" aria-labelledby="headlines">
                <div class="panel-head">
                    <h2 id="headlines">Headlines</h2>
                    <span class="dim">Last 3 days, from Finnhub</span>
                </div>
                <InvestmentNews />
            </section>

            <section class="panel" aria-labelledby="filings">
                <div class="panel-head">
                    <h2 id="filings">Filings with the SEC</h2>
                    <span class="dim">Last 90 days</span>
                </div>
                <FilingFeedList />
                <p class="dim">Funds don’t file these. Each date opens the filing on sec.gov.</p>
            </section>
        </div>
    </MoneyPage>
</template>
