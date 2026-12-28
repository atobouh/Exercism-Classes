# Log in over SSH, change the configuration, and check that it took.
# Run fake_router.py first. Needs: pip install netmiko
from netmiko import ConnectHandler

def configure(port=2222, host="127.0.0.1", username="admin", password="lab-password"):
    router = {"device_type": "cisco_ios", "host": host, "port": port,
              "username": username, "password": password}
    with ConnectHandler(**router) as conn:
        conn.send_config_set(["interface loopback0", "ip address 1.1.1.1 255.255.255.255"])
        return conn.send_command("show ip interface brief")

if __name__ == "__main__":
    print(configure())
