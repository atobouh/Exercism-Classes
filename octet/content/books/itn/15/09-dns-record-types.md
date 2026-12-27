+++
title = "DNS record types"
summary = "A, AAAA, CNAME, MX, NS and PTR: what each record answers and how a wrong one breaks access by name."
links = ["itn/15/05-dns"]
+++

A DNS server answers more than one kind of question. Each kind is a *record type*.

| Record | Question it answers | Example |
| --- | --- | --- |
| A | What is the IPv4 address of this name? | `www.example.com` to `203.0.113.10` |
| AAAA | What is the IPv6 address of this name? | `www.example.com` to `2001:db8::10` |
| CNAME | What is the real name behind this alias? | `shop.example.com` to `www.example.com` |
| MX | Which server receives mail for this domain? | `example.com` to `mail.example.com` |
| NS | Which servers are authoritative for this domain? | `example.com` to `ns1.example.com` |
| PTR | What name belongs to this address? | `203.0.113.10` to `www.example.com` |

## Diagnosing by name

Ping the address first. If the address answers and the name does not, the fault is DNS. Then ask which record the failing service needs: web browsing uses A or AAAA, mail delivery uses MX, and a reverse lookup uses PTR. On a PC, `nslookup` shows what the server returns.

```question
prompt = "Web access works, but other organisations cannot deliver mail to your domain. Which record do you check first?"
options = ["A for the web server", "MX", "PTR", "CNAME for www"]
answer = 1
why = "Sending mail servers look up the MX record to find where to deliver."
```

```question
prompt = "`shop.example.com` should always follow whatever address `www.example.com` has. Which record type does this?"
options = ["PTR", "NS", "CNAME", "MX"]
answer = 2
why = "A CNAME is an alias, so the address is kept in one place."
```

```question
prompt = "A user can ping 203.0.113.10 but not www.example.com. What is the most likely area of the fault?"
options = ["Routing", "Name resolution", "The physical link", "NAT"]
answer = 1
why = "The path to the address works, so only the name lookup is left."
```

```question
prompt = "Which record maps a name to an IPv6 address?"
options = ["A", "AAAA", "PTR", "NS"]
answer = 1
why = "AAAA holds an IPv6 address."
```
