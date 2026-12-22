# Contributing to DispatchLite

Start with a reproducible scenario. Supply a small JSON settings file, expected output with units, actual output and the model assumption involved. Remove private information and make sure you can share the data.

## A useful first check

Select **Two hours**. The load is zero in hour one, then 2 kWh in hour two. At perfect efficiency with no discharge penalty, buying 2 kWh at a cost of 2 units per kWh costs 4 units. Direct supply at 10 units per kWh would cost 20. Now lower the efficiency and compare. Check that the last stored energy still equals the starting value.

## Review checklist

1. Add a small regression case in model.test.js with your independent expectation. Run it before and after the change.
2. Keep numerical logic in model.js so that the CLI and browser give the same answer.
3. Run node --test with Node.js 22 or newer. Report the checks and versions you actually used.
4. Verify settings round trip, invalid inputs, keyboard navigation and CSV export in a browser. For changes affecting other users, update the README with assumptions and units.

Please describe any new dependency before adding it. Public issues should contain only anonymised data.
