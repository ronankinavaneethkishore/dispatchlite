# DispatchLite

**Which hours should a simulated battery serve?** Plan a storage schedule with the same initial and final charge. Compare it with the cost of importing the load directly.

![Computed chart of the default experiment](example.png)

## Try it offline

Extract the source archive, then open **index.html** in a current browser, leaving the adjacent files in place. No account, external service or package installation is required. Choose a scenario, change an input and click **Run experiment**. The chart cursor and table share a sample index. Use the arrow keys on the chart or the slider to inspect a row. **Save settings** preserves an editable input case. **JSON** exports the whole result, while **Export CSV** exports numeric data.

Select **Two hours**. The load is zero in hour one, then 2 kWh in hour two. At perfect efficiency with no discharge penalty, buying 2 kWh at a cost of 2 units per kWh costs 4 units. Direct supply at 10 units per kWh would cost 20. Now lower the efficiency and compare. Check that the last stored energy still equals the starting value.

## Input format

Enter up to 168 hourly rows with no header. Each row contains nonnegative load, solar generation and grid price. Choose initial energy in steps of 0.25 kWh. The rate caps the change inside the storage device for each hour.

| Setting | Meaning | Default and range |
| --- | --- | --- |
| capacity | Capacity (kWh) | 4 (1 to 30) |
| initial | Initial and final energy (kWh) | 1 (0 to 30) |
| rate | Storage change limit (kWh/h) | 2 (0.25 to 30) |
| eta | One-way efficiency (%) | 95 (50 to 100) |
| wear | Discharge cost (units/kWh stored) | 0.1 (0 to 1000) |
| profile | Hourly rows · load kWh, solar kWh, cost per grid kWh | See example file |

Example settings files you can load directly

[Default](default.json) · [Flat Tariff](flat-tariff.json) · [Two Hours](two-hours.json)

## Command line

Use Node.js 22+ from the project root. Commands work without npm install.

```sh
node cli.js default.json
node cli.js flat-tariff.json --csv > output.csv
node --test
```

The CLI writes results to standard output. Invalid input returns a nonzero exit status and a message on standard error. To embed the calculation, use the exported model.

```js
const {run, csv} = require('./model');
const settings = require('./default.json');
const result = run(settings);
console.log(result.metrics);
console.log(csv(result).split('\n')[0]);
```

The default result table contains ‘hour’, ‘load’, ‘solar’, ‘price’, ‘grid’, ‘start_kWh’, ‘end_kWh’, ‘spill’, ‘cost’. JSON includes scenario settings, numeric rows, graph metadata and summary metrics.

## Method and limits

A backward dynamic programme searches a grid of 0.25 kWh states. Only the required final state has zero terminal cost. A positive storage change Δ draws Δ/η energy, while discharge provides |Δ|η. The grid supplies remaining demand and unused solar is curtailed. Discharging more than the residual load is forbidden. Each hour's cost is imported energy times the chosen unit price plus a penalty per kWh removed from storage.

The result is optimal on this grid, given the full input profile. Rate limits are rounded down to feasible increments. There is no export revenue, financing, battery sizing, forecast uncertainty, standby loss or equipment control. Example prices are invented for a classroom model.

## Reliability

The model tests include numerical or behavioural checks, input rejection, deterministic replay, and a CLI round trip. The interface tests use stand-ins for browser objects. Before a release, check the actual browser, keyboard, phone layout, file import and downloads. Included examples are synthetic. Initial code and documentation were prepared with AI assistance. This is an independent educational prototype.

See [contributing](CONTRIBUTING.md) and the [MIT licence](LICENSE).
