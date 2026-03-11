#!/bin/bash
# Startet den Mosquitto MQTT Broker mit der Projektkonfiguration

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_FILE="$SCRIPT_DIR/mosquitto.conf"

if ! command -v mosquitto &> /dev/null; then
    echo "Fehler: Mosquitto ist nicht installiert."
    echo "Installation: sudo apt install mosquitto"
    exit 1
fi

echo "Starte Mosquitto MQTT Broker..."
echo "Konfiguration: $CONFIG_FILE"
echo "Port: 1883"
echo "Drücke Ctrl+C zum Beenden"
echo "---"

mosquitto -c "$CONFIG_FILE" -v
