# Lowpoint Price

Thinking about raising your prices, or running a discount? Write your price, cost per unit and sales in a `price` code block, add the changes you are considering, and the plugin shows what each one does to profit: how many sales you can lose after a price rise and still earn the same, or how many extra sales a discount needs just to break even on it.

![Lowpoint Price](images/screenshot.png)

## Quick start

Run the command **Lowpoint Price: Insert a price change calculator**, or write:

````
```price
currency: USD
period: month
price: 49
variable cost: 18
variable cost: 3%
sales: 300
fixed cost: 5000
change | Raise to 55 | price 55
change | Raise 10%, lose 5% | price +10%, sales -5%
change | 20% off sale | price -20%
change | Supplier +8% | variable cost +8%
```
````

## Block format

| Line | Meaning |
| --- | --- |
| `price: 49` | What you charge per unit (or per customer) today (required) |
| `variable cost: 18` | Cost per unit. Add a second line with a % (`variable cost: 3%`) for fees that are a share of the price |
| `sales: 300` | Units or customers per period today (required) |
| `fixed cost: 5000` | Optional. Used for profit after fixed costs |
| `period: month` | Label only (month, week, year) |
| `currency: USD` | Label only |
| `change \| name \| changes` | Comma separated: `price 55` sets, `price +10%` or `price -20%` scales, `price +5` adds. Works for price, variable cost, sales and fixed cost |

Lines starting with `#` and text after ` #` are comments.

## How it calculates

Margin per unit = price minus cost per unit (variable cost plus the % of price). Sales for the same profit = today's gross profit (margin x sales) divided by the new margin. A price rise of 10% on a 40% margin means you can lose 20% of your sales and still earn the same; a 20% discount on the same margin needs twice the sales. Profit at assumed sales = new margin x sales in that change, minus fixed costs. The plugin does not predict how customers react: put `sales -10%` into a change to test what you expect.

## Lowpoint Pro (optional, paid)

The calculator is free and complete. [Lowpoint Pro](https://machinebout.gumroad.com/l/lowpoint-pro-obsidian) (US$12, one time) adds two buttons under each block: **Copy as Markdown** (summary and table, ready to paste into a pricing decision note or a partner update) and **Export CSV** (saves the table next to your note for Excel or Google Sheets). The same key works in every Lowpoint plugin (Cash Flow, Runway, Break Even, MRR, Rate, Hire) and includes 9 ready money notes. Without a key the buttons only explain Pro.

To turn Pro on, paste your key in Settings > Lowpoint Price and press Verify.

## Privacy and network use

Everything is calculated in your vault. The plugin collects nothing, has no telemetry and needs no account. It makes exactly one kind of network request: when YOU press Verify for a Lowpoint Pro license key, the key and the product id are sent to Gumroad's license API (`https://api.gumroad.com/v2/licenses/verify`) to confirm the purchase. Nothing else is ever sent.

## Related

Other free Lowpoint plugins: [Lowpoint Sales Goal](https://community.obsidian.md/plugins/lowpoint-sales-goal) (leads and deals needed for a revenue goal), [Lowpoint Cash Flow](https://community.obsidian.md/plugins/lowpoint-cash-flow) (13 week cash forecast), [Lowpoint Runway](https://community.obsidian.md/plugins/lowpoint-runway) (runway and burn rate), [Lowpoint Break Even](https://community.obsidian.md/plugins/lowpoint-break-even) (break even point), [Lowpoint MRR](https://community.obsidian.md/plugins/lowpoint-mrr) (subscription revenue), [Lowpoint Rate](https://community.obsidian.md/plugins/lowpoint-rate) (freelance rate), [Lowpoint Hire](https://community.obsidian.md/plugins/lowpoint-hire) (cost of a new hire).

## License

MIT

## Support

This plugin is free and stays free. If it saves you time, you can leave a tip of any amount here: https://machinebout.gumroad.com/l/support-obsidian-plugins . A tip unlocks nothing; it helps pay for fixes and new features.
