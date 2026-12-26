# Run 16: the 22 main levels, today's simulation against the real GD runs (PC, 2026-12-26)

Code: origin/main bb301877. `node tests/gdruns.js`: 20 of 22 pass; 21 and 22 part more often than the test allows. Levels 1-15 and 17 never part;
16, 18, 19 are at their known numbers (9 and 10 for player 2, 10, 14); 20 is better than known: 35 (39 known), player 2 at 3.
Rows are player state only. "#" = button down. Reproduce: `node tools/gdruns.js <n> --at a-b`, with the switch set in the environment.

| level | allowed | today | switch | with it off | new partings |
|---|---|---|---|---|---|
| 21 | 0 | 2 | `GDLM_SPIDERDROP` | 0 | 9481, 9508 (only two; both spider) |
| 22 | 82 | 87 | `GDLM_TURNTOUCH` | 82 (`0`, `flat` and `skew` all 82) | 6642, 6781, 6782 (ball), then 6836 (ball), 11893 (cube) |

`GDLM_WAVELAND=0` changes nothing on 21 or 22.

## Level 21: GDLM_SPIDERDROP

GD throws the spider at -16.5 (row 9480), then -15 (row 9481). Ours goes on to -16.629 on row 9481, so it is 0.338 lower until it lands at 9508.
The rule says a button already up is capped at once, and GD's row 9481 has the button up. The recorded events are press 9480, release 9482, so on
that step our `inp.held` is probably still true (a reading of lib/physics.js `dropUp`, not tested): the button test looks one tick late here.
Not caused by `asGame`: without it the same two partings.

With the rule:

```
   tick |   sim x        y      vy          |   game x       y      vy
9476 . |  12308.96  226.496   1.118 spider |  12308.96  226.467   1.118 spider
9477 . |  12310.26  226.718   0.989 spider |  12310.26  226.689   0.989 spider
9478 . |  12311.56  226.912    0.86 spider |  12311.56  226.883    0.86 spider
9479 # |  12312.86  227.076   0.731 spider |  12312.86  227.047   0.731 spider
9480 # |  12314.15  227.212   0.602 spider |  12314.15  227.183   -16.5 spider
9481 . |  12315.45  223.470 -16.629 spider (black orb) |  12315.45  223.808     -15 spider
9482 . |  12316.75  220.095     -15 spider |  12316.75  220.433     -15 spider
9483 . |  12318.05  216.720     -15 spider |  12318.05  217.058     -15 spider
9484 . |  12319.34  213.345     -15 spider |  12319.34  213.683     -15 spider
9485 . |  12320.64  209.970     -15 spider |  12320.64  210.308     -15 spider
9486 . |  12321.94  206.595     -15 spider |  12321.94  206.933     -15 spider
```

Rule off:

```
9476 . |  12308.96  226.496   1.118 spider |  12308.96  226.467   1.118 spider
9477 . |  12310.26  226.718   0.989 spider |  12310.26  226.689   0.989 spider
9478 . |  12311.56  226.912    0.86 spider |  12311.56  226.883    0.86 spider
9479 # |  12312.86  227.076   0.731 spider |  12312.86  227.047   0.731 spider
9480 # |  12314.15  227.212   0.602 spider |  12314.15  227.183   -16.5 spider
9481 . |  12315.45  223.837     -15 spider (black orb) |  12315.45  223.808     -15 spider
9482 . |  12316.75  220.462     -15 spider |  12316.75  220.433     -15 spider
9483 . |  12318.05  217.087     -15 spider |  12318.05  217.058     -15 spider
9484 . |  12319.34  213.712     -15 spider |  12319.34  213.683     -15 spider
9485 . |  12320.64  210.337     -15 spider |  12320.64  210.308     -15 spider
9486 . |  12321.94  206.962     -15 spider |  12321.94  206.933     -15 spider
```

## Level 22: GDLM_TURNTOUCH

The spot PHYSICS.md calls "not found": the rule on and off give different paths only in ticks 6642-6724 and 6781-11892. No parting goes away with the
rule on; five are added. What it changes is the tick the player is stopped in x: with the rule on that comes one tick later than with it off,
both times. At 6781 GD does what the rule-off run does, exactly. At 6642 GD is ahead of both (0.84 behind the rule-off run in x, 0.77 past the
rule-on run). 6836 and 11893 follow from the x offset left by 6781.

### 6642
With the rule:

```
   tick |   sim x        y      vy          |   game x       y      vy
6636 . |   8243.92  690.022  -7.345 ball |   8243.89  690.022  -7.346 ball
6637 . |   8242.23  688.408  -7.474 ball |   8242.21  688.408  -7.475 ball
6638 . |   8240.52  686.794  -7.603 ball |   8240.50  686.794  -7.604 ball
6639 . |   8238.78  685.180  -7.732 ball |   8238.76  685.180  -7.733 ball
6640 . |   8237.02  683.565  -7.861 ball |   8236.99  683.565  -7.862 ball
6641 . |   8235.22  681.951   -7.99 ball |   8235.19  681.951  -7.991 ball
6642 . |   8233.39  680.337  -8.119 ball |   8234.16  680.337       0 ball
6643 . |   8232.99  678.723       0 ball |   8233.77  678.723       0 ball
6644 . |   8232.79  677.108       0 ball |   8233.47  677.108       0 ball
6645 . |   8232.61  675.494       0 ball |   8233.21  675.494       0 ball
6646 . |   8232.44  673.880       0 ball |   8232.99  673.880       0 ball
6647 . |   8232.29  672.266       0 ball |   8232.79  672.266       0 ball
6648 . |   8232.15  670.651       0 ball |   8232.61  670.651       0 ball
6649 . |   8232.02  669.037       0 ball |   8232.44  669.037       0 ball
6650 . |   8231.90  667.423       0 ball |   8232.29  667.423       0 ball
```

Rule off:

```
6636 . |   8243.92  690.022  -7.345 ball |   8243.89  690.022  -7.346 ball
6637 . |   8242.23  688.408  -7.474 ball |   8242.21  688.408  -7.475 ball
6638 . |   8240.52  686.794  -7.603 ball |   8240.50  686.794  -7.604 ball
6639 . |   8238.78  685.180  -7.732 ball |   8238.76  685.180  -7.733 ball
6640 . |   8237.02  683.565  -7.861 ball |   8236.99  683.565  -7.862 ball
6641 . |   8235.22  681.951   -7.99 ball |   8235.19  681.951  -7.991 ball
6642 . |   8235.00  680.337       0 ball |   8234.16  680.337       0 ball
6643 . |   8234.16  678.723       0 ball |   8233.77  678.723       0 ball
6644 . |   8233.77  677.108       0 ball |   8233.47  677.108       0 ball
6645 . |   8233.47  675.494       0 ball |   8233.21  675.494       0 ball
6646 . |   8233.21  673.880       0 ball |   8232.99  673.880       0 ball
6647 . |   8232.99  672.266       0 ball |   8232.79  672.266       0 ball
6648 . |   8232.79  670.651       0 ball |   8232.61  670.651       0 ball
6649 . |   8232.61  669.037       0 ball |   8232.44  669.037       0 ball
6650 . |   8232.44  667.423       0 ball |   8232.29  667.423       0 ball
```

### 6781, 6782
With the rule:

```
   tick |   sim x        y      vy          |   game x       y      vy
6776 . |   8243.46  464.026  -8.586 ball |   8243.34  464.026  -8.586 ball
6777 . |   8241.50  462.412  -8.715 ball |   8241.38  462.412  -8.715 ball
6778 . |   8239.51  460.798  -8.844 ball |   8239.39  460.798  -8.844 ball
6779 . |   8237.49  459.184  -8.973 ball |   8237.38  459.183  -8.973 ball
6780 . |   8235.45  457.569  -9.102 ball |   8235.33  457.569  -9.102 ball
6781 . |   8233.47  455.955       0 ball |   8235.00  455.955       0 ball
6782 . |   8233.21  454.341       0 ball |   8234.16  454.341       0 ball
6783 . |   8232.99  452.727       0 ball |   8233.77  452.726       0 ball
6784 . |   8232.79  451.112       0 ball |   8233.47  451.112       0 ball
6785 . |   8232.61  449.498       0 ball |   8233.21  449.498       0 ball
6786 . |   8232.44  447.884       0 ball |   8232.99  447.884       0 ball
6787 . |   8232.29  446.270       0 ball |   8232.79  446.269       0 ball
6788 . |   8232.15  444.655       0 ball |   8232.61  444.655       0 ball
```

Rule off:

```
6776 . |   8243.46  464.026  -8.586 ball |   8243.34  464.026  -8.586 ball
6777 . |   8241.50  462.412  -8.715 ball |   8241.38  462.412  -8.715 ball
6778 . |   8239.51  460.798  -8.844 ball |   8239.39  460.798  -8.844 ball
6779 . |   8237.49  459.184  -8.973 ball |   8237.38  459.183  -8.973 ball
6780 . |   8235.45  457.569  -9.102 ball |   8235.33  457.569  -9.102 ball
6781 . |   8235.00  455.955       0 ball |   8235.00  455.955       0 ball
6782 . |   8234.16  454.341       0 ball |   8234.16  454.341       0 ball
6783 . |   8233.77  452.727       0 ball |   8233.77  452.726       0 ball
6784 . |   8233.47  451.112       0 ball |   8233.47  451.112       0 ball
6785 . |   8233.21  449.498       0 ball |   8233.21  449.498       0 ball
6786 . |   8232.99  447.884       0 ball |   8232.99  447.884       0 ball
6787 . |   8232.79  446.270       0 ball |   8232.79  446.269       0 ball
6788 . |   8232.61  444.655       0 ball |   8232.61  444.655       0 ball
```

### 6836
With the rule:

```
   tick |   sim x        y      vy          |   game x       y      vy
6833 . |   8288.19  372.014   8.715 ball^ |   8288.62  372.014   8.715 ball^
6834 . |   8290.18  370.399   8.844 ball^ |   8290.61  370.399   8.844 ball^
6835 . |   8292.20  368.785   8.973 ball^ |   8292.63  368.785   8.973 ball^
6836 . |   8294.25  367.171   9.102 ball^ |   8294.23  367.171       0 ball^
6837 . |   8294.79  365.557       0 ball^ |   8294.53  365.557       0 ball^
6838 . |   8295.01  363.942       0 ball^ |   8294.79  363.942       0 ball^
6839 # |   8295.21  362.328       0 ball^ |   8295.01  362.328       0 ball^
```

Rule off:

```
6833 . |   8288.50  372.014   8.715 ball^ |   8288.62  372.014   8.715 ball^
6834 . |   8290.49  370.399   8.844 ball^ |   8290.61  370.399   8.844 ball^
6835 . |   8292.51  368.785   8.973 ball^ |   8292.63  368.785   8.973 ball^
6836 . |   8294.23  367.171       0 ball^ |   8294.23  367.171       0 ball^
6837 . |   8294.53  365.557       0 ball^ |   8294.53  365.557       0 ball^
6838 . |   8294.79  363.942       0 ball^ |   8294.79  363.942       0 ball^
6839 # |   8295.01  362.328       0 ball^ |   8295.01  362.328       0 ball^
```

### 11893
With the rule:

```
   tick |   sim x        y      vy          |   game x       y      vy
11889 . |  16126.81  400.298   5.409 cube^ mini (turn) |  16126.46  400.298   5.409 cube^ mini
11890 . |  16128.08  401.596   5.625 cube^ mini |  16127.73  401.596   5.625 cube^ mini
11891 . |  16129.39  402.895   5.841 cube^ mini |  16129.04  402.895   5.841 cube^ mini
11892 . |  16130.75  404.193   6.057 cube^ mini |  16130.41  404.193   6.057 cube^ mini
11893 . |  16131.00  405.491       0 cube^ mini |  16131.00  405.491       0 cube^ mini
11894 . |  16131.00  406.789       0 cube^ mini |  16131.00  406.789       0 cube^ mini
11895 . |  16131.00  408.088       0 cube^ mini |  16131.00  408.088       0 cube^ mini
11896 . |  16131.00  409.386       0 cube^ mini |  16131.00  409.386       0 cube^ mini
```

Rule off:

```
11889 . |  16126.64  400.298   5.409 cube^ mini (turn) |  16126.46  400.298   5.409 cube^ mini
11890 . |  16127.91  401.596   5.625 cube^ mini |  16127.73  401.596   5.625 cube^ mini
11891 . |  16129.22  402.895   5.841 cube^ mini |  16129.04  402.895   5.841 cube^ mini
11892 . |  16130.59  404.193   6.057 cube^ mini |  16130.41  404.193   6.057 cube^ mini
11893 . |  16131.00  405.491       0 cube^ mini |  16131.00  405.491       0 cube^ mini
11894 . |  16131.00  406.789       0 cube^ mini |  16131.00  406.789       0 cube^ mini
11895 . |  16131.00  408.088       0 cube^ mini |  16131.00  408.088       0 cube^ mini
11896 . |  16131.00  409.386       0 cube^ mini |  16131.00  409.386       0 cube^ mini
```

## The other switches

The named switches first, then the rest of the `GDLM_` switches in lib/physics.js, each set to 0 on both levels. Stopped after a bit over 100 of 328,
as the two above already account for every new parting. Of those tried, no other one brings 21 or 22 down with the level still cleared.


# claude/project-thread-om045w at 456b16ff on the main levels (PC, 2026-12-26 16:20 UTC)

`node tests/gdruns.js`: 19 of 22 pass. 20, 21, 22 fail; every other level as in the table at the top. Each `GDLM_` switch the branch adds or touches
was set to 0, one at a time, on 20, 21 and 22 (19 switches).

| level | this branch | allowed | switch | with it off |
|---|---|---|---|---|
| 20 | simulation DIES at 8885 (GD clears), 709 partings | 39 | `GDLM_FLIPROBOT` | clears, 33 partings |
| 21 | clears, 2 partings (9481, 9508: unchanged) | 0 | `GDLM_SPIDERDROP` | 0 partings |
| 22 | simulation DIES at 9120 (GD clears), 40 partings | 82 | `GDLM_TURNTOUCH` | clears, 82 partings |

- 20: a robot on the ground meets the upside-down gravity portal at 8130. GD moves it 88 units down on that tick (285 to 197), and so do we with
  the rule off; the rule keeps it at 285.
- 22: narrowed, the rule is worse than on main: at 6642 the player is now stopped two ticks after the rule-off run (one before). GD's own stop
  lies between the two.
- 21: the narrowing does not reach it; the rows are the ones above.
- No change on these three levels with any of the others off, except `GDLM_CARRY=0`, which makes 20 and 22 worse.

So the branch is not merged into the PC's: the gauntlets go on with origin/main's physics until these three pass.

## Level 20, GDLM_FLIPROBOT, tick 8130

With the rule:

```
   tick |   sim x        y      vy          |   game x       y      vy
8126 . |  12216.47  285.000       0 robot |  12216.79  285.000       0 robot
8127 . |  12217.77  285.000       0 robot |  12218.09  285.000       0 robot
8128 . |  12219.07  285.000       0 robot |  12219.39  285.000       0 robot
8129 . |  12220.37  285.000       0 robot |  12220.68  285.000       0 robot
8130 . |  12221.67  284.956  -0.097 robot^ (gravity portal (upside down)) |  12221.98  197.000  -0.097 robot^
8131 . |  12222.96  284.978   0.097 robot^ |  12223.60  197.022   0.097 robot^
8132 . |  12224.26  285.044   0.291 robot^ |  12225.21  197.087   0.291 robot^
8133 . |  12225.56  285.153   0.485 robot^ |  12226.83  197.196   0.485 robot^
8134 . |  12226.86  285.306   0.679 robot^ |  12228.44  197.349   0.679 robot^
8135 . |  12228.16  285.502   0.873 robot^ |  12230.05  197.546   0.873 robot^
8136 . |  12229.45  285.742   1.067 robot^ |  12231.67  197.786   1.067 robot^
8137 . |  12230.75  286.026   1.261 robot^ |  12233.28  198.069   1.261 robot^
8138 . |  12232.05  286.353   1.455 robot^ |  12234.90  198.397   1.455 robot^
```

Rule off:

```
   tick |   sim x        y      vy          |   game x       y      vy
8126 . |  12216.47  285.000       0 robot |  12216.79  285.000       0 robot
8127 . |  12217.77  285.000       0 robot |  12218.09  285.000       0 robot
8128 . |  12219.07  285.000       0 robot |  12219.39  285.000       0 robot
8129 . |  12220.37  285.000       0 robot |  12220.68  285.000       0 robot
8130 . |  12221.67  197.000  -0.097 robot^ (gravity portal (upside down)) |  12221.98  197.000  -0.097 robot^
8131 . |  12223.28  197.022   0.097 robot^ |  12223.60  197.022   0.097 robot^
8132 . |  12224.89  197.087   0.291 robot^ |  12225.21  197.087   0.291 robot^
8133 . |  12226.51  197.196   0.485 robot^ |  12226.83  197.196   0.485 robot^
8134 . |  12228.12  197.349   0.679 robot^ |  12228.44  197.349   0.679 robot^
8135 . |  12229.74  197.546   0.873 robot^ |  12230.05  197.546   0.873 robot^
8136 . |  12231.35  197.786   1.067 robot^ |  12231.67  197.786   1.067 robot^
8137 . |  12232.97  198.069   1.261 robot^ |  12233.28  198.069   1.261 robot^
8138 . |  12234.58  198.397   1.455 robot^ |  12234.90  198.397   1.455 robot^
```

## Level 22, GDLM_TURNTOUCH narrowed, tick 6642

With the rule:

```
   tick |   sim x        y      vy          |   game x       y      vy
6638 . |   8240.52  686.794  -7.603 ball |   8240.50  686.794  -7.604 ball
6639 . |   8238.78  685.180  -7.732 ball |   8238.76  685.180  -7.733 ball
6640 . |   8237.02  683.565  -7.861 ball |   8236.99  683.565  -7.862 ball
6641 . |   8235.22  681.951   -7.99 ball |   8235.19  681.951  -7.991 ball
6642 . |   8233.39  680.337  -8.119 ball |   8234.16  680.337       0 ball
6643 . |   8231.60  678.723       0 ball |   8233.77  678.723       0 ball
6644 . |   8231.51  677.108       0 ball |   8233.47  677.108       0 ball
6645 . |   8231.43  675.494       0 ball |   8233.21  675.494       0 ball
6646 . |   8231.36  673.880       0 ball |   8232.99  673.880       0 ball
6647 . |   8231.29  672.266       0 ball |   8232.79  672.266       0 ball
6648 . |   8231.23  670.651       0 ball |   8232.61  670.651       0 ball
6649 . |   8231.18  669.037       0 ball |   8232.44  669.037       0 ball
6650 . |   8231.13  667.423       0 ball |   8232.29  667.423       0 ball
```

Rule off:

```
   tick |   sim x        y      vy          |   game x       y      vy
6638 . |   8240.52  686.794  -7.603 ball |   8240.50  686.794  -7.604 ball
6639 . |   8238.78  685.180  -7.732 ball |   8238.76  685.180  -7.733 ball
6640 . |   8237.02  683.565  -7.861 ball |   8236.99  683.565  -7.862 ball
6641 . |   8235.22  681.951   -7.99 ball |   8235.19  681.951  -7.991 ball
6642 . |   8235.00  680.337       0 ball |   8234.16  680.337       0 ball
6643 . |   8234.16  678.723       0 ball |   8233.77  678.723       0 ball
6644 . |   8233.77  677.108       0 ball |   8233.47  677.108       0 ball
6645 . |   8233.47  675.494       0 ball |   8233.21  675.494       0 ball
6646 . |   8233.21  673.880       0 ball |   8232.99  673.880       0 ball
6647 . |   8232.99  672.266       0 ball |   8232.79  672.266       0 ball
6648 . |   8232.79  670.651       0 ball |   8232.61  670.651       0 ball
6649 . |   8232.61  669.037       0 ball |   8232.44  669.037       0 ball
6650 . |   8232.44  667.423       0 ball |   8232.29  667.423       0 ball
```

# claude/project-thread-om045w at 3958fe65 (3rd ask): 22 of 22 pass (PC, 2026-12-26 16:30 UTC)

Levels 20, 21 and 22 are inside their known numbers now (33, 0, 82). The gauntlets go on with this physics after group 41-50, which was
already solving on main's. Output of `node tests/gdruns.js`:

```
ok   1: game cleared 20580, sim cleared 20371, 0 parting(s)
ok   2: game cleared 19512, sim cleared 19310, 0 parting(s)
ok   3: game cleared 21547, sim cleared 21346, 0 parting(s)
ok   4: game cleared 19440, sim cleared 19237, 0 parting(s)
ok   5: game cleared 20024, sim cleared 19819, 0 parting(s)
ok   6: game cleared 19284, sim cleared 19079, 0 parting(s)
ok   7: game cleared 20680, sim cleared 20479, 0 parting(s)
ok   8: game cleared 22964, sim cleared 22758, 0 parting(s)
ok   9: game cleared 18932, sim cleared 18726, 0 parting(s)
ok   10: game cleared 19512, sim cleared 19303, 0 parting(s)
ok   11: game cleared 22960, sim cleared 22754, 0 parting(s)
ok   12: game cleared 19928, sim cleared 19721, 0 parting(s)
ok   13: game cleared 20304, sim cleared 20103, 0 parting(s)
ok   14: game cleared 20768, sim cleared 20565, 0 parting(s)
ok   15: game cleared 19516, sim cleared 19300, 0 parting(s)
ok   16: game cleared 21172, sim cleared 20978, 9 parting(s) (9 known), second player 10 (10 known)
ok   17: game cleared 23876, sim cleared 23668, 0 parting(s), second player 0
ok   18: game cleared 21396, sim cleared 21184, 10 parting(s) (10 known)
ok   19: game cleared 23260, sim cleared 23058, 14 parting(s) (14 known)
ok   20: game cleared 23896, sim cleared 23695, 33 parting(s) (39 known), second player 3 (3 known)
ok   21: game cleared 20464, sim cleared 20259, 0 parting(s)
ok   22: game cleared 21955, sim cleared 21709, 82 parting(s) (82 known)
22 of 22 levels play in the simulation as in GD
```

# origin/main at 03650679 (PR 950, seven more rules): 22 of 22 pass (PC, 2026-12-26 17:02 UTC)

Nothing parts more or ends elsewhere than on 3958fe65. Level 18 went from 10 partings to 2, so its known number can go down to 2.
Power #1, Power #2 and Acid #3 part where they did (5817 second player, 1695, 2344).

```
ok   1: game cleared 20580, sim cleared 20371, 0 parting(s)
ok   2: game cleared 19512, sim cleared 19310, 0 parting(s)
ok   3: game cleared 21547, sim cleared 21346, 0 parting(s)
ok   4: game cleared 19440, sim cleared 19237, 0 parting(s)
ok   5: game cleared 20024, sim cleared 19819, 0 parting(s)
ok   6: game cleared 19284, sim cleared 19079, 0 parting(s)
ok   7: game cleared 20680, sim cleared 20479, 0 parting(s)
ok   8: game cleared 22964, sim cleared 22758, 0 parting(s)
ok   9: game cleared 18932, sim cleared 18726, 0 parting(s)
ok   10: game cleared 19512, sim cleared 19303, 0 parting(s)
ok   11: game cleared 22960, sim cleared 22754, 0 parting(s)
ok   12: game cleared 19928, sim cleared 19721, 0 parting(s)
ok   13: game cleared 20304, sim cleared 20103, 0 parting(s)
ok   14: game cleared 20768, sim cleared 20565, 0 parting(s)
ok   15: game cleared 19516, sim cleared 19300, 0 parting(s)
ok   16: game cleared 21172, sim cleared 20978, 9 parting(s) (9 known), second player 10 (10 known)
ok   17: game cleared 23876, sim cleared 23668, 0 parting(s), second player 0
ok   18: game cleared 21396, sim cleared 21184, 2 parting(s) (10 known)
ok   19: game cleared 23260, sim cleared 23058, 14 parting(s) (14 known)
ok   20: game cleared 23896, sim cleared 23695, 33 parting(s) (33 known), second player 3 (3 known)
ok   21: game cleared 20464, sim cleared 20259, 0 parting(s)
ok   22: game cleared 21955, sim cleared 21709, 82 parting(s) (82 known)
22 of 22 levels play in the simulation as in GD
```

# origin/main at f32a925f (PR 951, four more rules): 22 of 22 pass (PC, 2026-12-26 17:30 UTC)

The same line for every level as on PR 950. Level 21 (Fingerdash) has no parting and matches GD on every tick from 18156 to 18164, so GDLM_SINKSNAP does not
touch it. Power #1, Power #2 and Acid #3 part where they did.
