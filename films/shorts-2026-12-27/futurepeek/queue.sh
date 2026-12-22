cd /home/claude/fp
while [ ! -f girl/0159.png ]; do sleep 5; done
python3 valley.py AB > valley.log 2>&1
python3 rbird.py B1 B3 B2 > bird.log 2>&1
