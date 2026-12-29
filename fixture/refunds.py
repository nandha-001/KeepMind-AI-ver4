from payments import charge
def refund(amount):
    return -charge(amount)
