# Vötsch Environmental Chamber Integration (Type 23)

Configuration details for integrating Vötsch environmental chambers with the [[Maccor Automated Test System]] via the [[Vötsch S!MCOM Controller]].

**Source:** [Source: Maccor_Help_Manual_Advanced_Features.pdf, Page 476 (Section 10.3.3)]

---

## Overview

The Vötsch environmental chamber is classified as **Type 23** in the Maccor system. Integration requires configuration on both the chamber's [[S!MCOM Controller]] and the Maccor [[System.ini Configuration]] file.

**Key Relationship:**
- [Maccor Test System] --communicates_with--> [Vötsch S!MCOM Controller] --via_protocol--> [J-Bus TCP/IP]

---

## S!MCOM Controller Default Settings

The following settings must be configured directly on the [[Vötsch S!MCOM Controller]]:

| Parameter | Value | Notes |
|-----------|-------|-------|
| **Protocol** | J-Bus TCP/IP | Communication protocol |
| **TCP/IP Address** | 192.168.1.10X | Where X = chamber number |
| **Port** | 7778 | Must match System.ini setting |
| **Netmask** | 255.255.0.0 or 255.255.255.0 | Either acceptable |
| **Gateway** | Don't care | Not required |
| **Mode** | REMOTE | Must be set to remote control |

### Chamber IP Address Assignment

| Chamber Number | IP Address |
|----------------|------------|
| Chamber 1 | 192.168.1.101 |
| Chamber 2 | 192.168.1.102 |
| Chamber 3 | 192.168.1.103 |
| Chamber N | 192.168.1.(100+N) |

**CRITICAL:** The chamber number is added to the base IP address (192.168.1.100). Be aware of possible IP conflicts including the tester PC itself.

---

## System.ini Configuration Parameters

The following parameters must be set in the [[System.ini Configuration]] file:

```ini
Environmental_Chamber=23
Environmental_Chamber_Use_IP=1
Environmental_Chamber_IP=192.168.1.100
Environmental_Chamber_Port=7778
```

### Parameter Details

| Parameter | Value | Description |
|-----------|-------|-------------|
| `Environmental_Chamber` | 23 | Identifies Vötsch as chamber type |
| `Environmental_Chamber_Use_IP` | 1 | Enables IP-based communication (1 = enabled) |
| `Environmental_Chamber_IP` | 192.168.1.100 | **Base address** - chamber number is added to this |
| `Environmental_Chamber_Port` | 7778 | TCP port - must match controller setting |

---

## Network Configuration Requirements

1. **Tester PC Network Segment:** The tester PC must have an IP address in the same network segment as the chambers
2. **IP Conflict Avoidance:** Ensure no IP conflicts exist between:
   - Chamber IP addresses (192.168.1.101, 192.168.1.102, etc.)
   - Tester PC IP address
   - Base address (192.168.1.100)
3. **Port Consistency:** The port value (7778) must be identical in both:
   - System.ini (`Environmental_Chamber_Port`)
   - S!MCOM controller configuration

**Relationship Chain:**
[System.ini] --defines--> [Environmental_Chamber_IP=192.168.1.100] --base_for--> [Chamber IP Calculation] --formula--> [Base + Chamber Number]

---

## Troubleshooting

### Common Issues

| Symptom | Likely Cause | Solution |
|---------|--------------|----------|
| No communication | Port mismatch | Verify port 7778 in both System.ini and controller |
| Chamber not found | Wrong IP segment | Ensure tester PC is in 192.168.1.x subnet |
| IP conflict | Duplicate address | Check no device uses chamber's calculated IP |
| Controller unresponsive | Not in REMOTE mode | Set S!MCOM to REMOTE |

---

## Related Pages

- [[System.ini Configuration]]
- [[Maccor Advanced Features Overview]]
- [[Environmental Chamber Types]]
- [[J-Bus TCP/IP Protocol]]
- [[Network Configuration]]

