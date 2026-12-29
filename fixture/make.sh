set -eu
out="$PWD/fixture"
dir=$(mktemp -d)
cd "$dir"
git init -q
commit(){
 git add .
 git -c user.name="$1" -c user.email="demo@example.invalid" commit -qm "$2"
}
printf 'def charge(amount):\n    return round(amount, 2)\n' > payments.py
printf 'from payments import charge\ndef checkout(price):\n    return charge(price)\n' > orders.py
commit Ananya "Add checkout"
printf 'from orders import checkout\ndef submit(amount):\n    return checkout(amount)\n' > app.py
printf 'from payments import charge\ndef refund(amount):\n    return -charge(amount)\n' > refunds.py
printf '\n# Called from app.py\n' >> orders.py
commit Ravi "Connect app and refunds"
printf 'from app import submit\ndef test_submit():\n    assert submit(10) == 10\n' > test_app.py
printf '\n# Covered by test_submit\n' >> app.py
commit Meera "Test application"
printf '\n# Round to currency precision\n' >> payments.py
commit Ananya "Document amounts"
git -c core.quotePath=false log --no-merges --no-renames -n 500 --format="@@%H %aN" --name-only > "$out/history.txt"
cp *.py "$out/"
