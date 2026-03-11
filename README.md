# MQTT Serverraum-Überwachung Simulator

Dieses Projekt simuliert Sensordaten einer Serverraum-Überwachung und veröffentlicht diese über MQTT. Die Daten können mit Node-RED oder anderen MQTT-Clients empfangen werden.

## Voraussetzungen

- Python 3.8+
- Mosquitto MQTT Broker
- (Optional) Node-RED für die Visualisierung

## Installation

### 1. Mosquitto installieren (Raspberry Pi / Debian)

```bash
sudo apt update
sudo apt install mosquitto mosquitto-clients
```

### 2. Python-Abhängigkeiten installieren

```bash
pip install -r requirements.txt
```

## Nutzung

### 1. MQTT Broker starten

In einem Terminal:

```bash
./mosquitto/start_broker.sh
```

Oder alternativ mit systemd (falls Mosquitto als Service läuft):

```bash
sudo systemctl start mosquitto
```

### 2. Simulator starten

In einem zweiten Terminal:

```bash
python sensor_simulator.py
```

Der Simulator veröffentlicht alle 5 Sekunden (konfigurierbar in `config.py`) Sensordaten.

## MQTT Topics

| Topic | Beschreibung | Format |
|-------|--------------|--------|
| `serverraum/temperatur` | Aktuelle Temperatur | Zahl (°C) |
| `serverraum/luftfeuchtigkeit` | Aktuelle Luftfeuchtigkeit | Zahl (%) |
| `serverraum/status` | Kompletter Status | JSON |

### JSON-Format (serverraum/status)

```json
{
  "timestamp": "2026-03-11T14:30:00.123456",
  "temperatur": 22.5,
  "luftfeuchtigkeit": 45.2,
  "einheit_temp": "°C",
  "einheit_feuchte": "%"
}
```

## Node-RED Integration

1. Node-RED starten
2. `mqtt in`-Node hinzufügen
3. Konfiguration:
   - Server: `localhost:1883`
   - Topic: `serverraum/#` (für alle Topics) oder einzelne Topics
4. Mit `json`-Node den Status parsen
5. Mit Dashboard-Nodes visualisieren (z.B. Gauge, Chart)

### Beispiel-Flow

```
[mqtt in] -> [json] -> [dashboard gauge]
```

## Konfiguration

Alle Einstellungen können in `config.py` angepasst werden:

| Parameter | Beschreibung | Standard |
|-----------|--------------|----------|
| `MQTT_BROKER_HOST` | Broker-Adresse | localhost |
| `MQTT_BROKER_PORT` | Broker-Port | 1883 |
| `PUBLISH_INTERVAL` | Intervall in Sekunden | 5 |
| `TEMPERATUR_MIN/MAX` | Temperaturbereich | 18-28°C |
| `LUFTFEUCHTIGKEIT_MIN/MAX` | Feuchtigkeitsbereich | 30-60% |

## Testen mit mosquitto_sub

Um die MQTT-Nachrichten zu testen:

```bash
mosquitto_sub -h localhost -t "serverraum/#" -v
```

## Projektstruktur

```
MQTTProject/
├── requirements.txt      # Python-Abhängigkeiten
├── mosquitto/
│   ├── mosquitto.conf    # Broker-Konfiguration
│   └── start_broker.sh   # Startskript
├── config.py             # Simulator-Konfiguration
├── sensor_simulator.py   # Hauptprogramm
└── README.md
```
