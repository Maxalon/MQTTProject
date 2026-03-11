#!/usr/bin/env python3
"""
MQTT Serverraum-Überwachung Simulator

Simuliert Temperatur- und Luftfeuchtigkeitssensoren eines Serverraums
und veröffentlicht die Daten über MQTT.
"""

import json
import random
import signal
import sys
import time
from datetime import datetime

import paho.mqtt.client as mqtt

import config


class SensorSimulator:
    """Simuliert Serverraum-Sensoren mit realistischen Schwankungen."""

    def __init__(self):
        self.temperatur = config.TEMPERATUR_START
        self.luftfeuchtigkeit = config.LUFTFEUCHTIGKEIT_START
        self.running = False
        self.client = None

    def _random_walk(self, current: float, min_val: float, max_val: float, max_change: float) -> float:
        """Erzeugt realistische Schwankungen durch Random-Walk."""
        change = random.uniform(-max_change, max_change)
        new_value = current + change

        if random.random() < config.ANOMALY_CHANCE:
            anomaly = random.uniform(-max_change * 3, max_change * 3)
            new_value += anomaly

        return max(min_val, min(max_val, new_value))

    def update_sensors(self):
        """Aktualisiert die simulierten Sensorwerte."""
        self.temperatur = self._random_walk(
            self.temperatur,
            config.TEMPERATUR_MIN,
            config.TEMPERATUR_MAX,
            config.MAX_CHANGE_TEMP
        )
        self.luftfeuchtigkeit = self._random_walk(
            self.luftfeuchtigkeit,
            config.LUFTFEUCHTIGKEIT_MIN,
            config.LUFTFEUCHTIGKEIT_MAX,
            config.MAX_CHANGE_HUMIDITY
        )

    def get_status_json(self) -> str:
        """Erstellt JSON-Status mit allen Sensordaten."""
        status = {
            "timestamp": datetime.now().isoformat(),
            "temperatur": round(self.temperatur, 2),
            "luftfeuchtigkeit": round(self.luftfeuchtigkeit, 2),
            "einheit_temp": "°C",
            "einheit_feuchte": "%"
        }
        return json.dumps(status)

    def on_connect(self, client, userdata, flags, reason_code, properties):
        """Callback bei erfolgreicher MQTT-Verbindung."""
        if reason_code == 0:
            print(f"Verbunden mit MQTT Broker: {config.MQTT_BROKER_HOST}:{config.MQTT_BROKER_PORT}")
        else:
            print(f"Verbindungsfehler: {reason_code}")

    def on_disconnect(self, client, userdata, flags, reason_code, properties):
        """Callback bei Verbindungstrennung."""
        print(f"Verbindung getrennt (Code: {reason_code})")

    def connect(self):
        """Stellt Verbindung zum MQTT Broker her."""
        self.client = mqtt.Client(
            callback_api_version=mqtt.CallbackAPIVersion.VERSION2,
            client_id=config.MQTT_CLIENT_ID
        )
        self.client.on_connect = self.on_connect
        self.client.on_disconnect = self.on_disconnect

        print(f"Verbinde mit {config.MQTT_BROKER_HOST}:{config.MQTT_BROKER_PORT}...")
        self.client.connect(config.MQTT_BROKER_HOST, config.MQTT_BROKER_PORT, keepalive=60)
        self.client.loop_start()

    def disconnect(self):
        """Trennt die MQTT-Verbindung."""
        if self.client:
            self.client.loop_stop()
            self.client.disconnect()
            print("MQTT-Verbindung getrennt.")

    def publish_data(self):
        """Veröffentlicht aktuelle Sensordaten über MQTT."""
        temp_str = f"{self.temperatur:.2f}"
        humidity_str = f"{self.luftfeuchtigkeit:.2f}"
        status_json = self.get_status_json()

        self.client.publish(config.TOPIC_TEMPERATUR, temp_str)
        self.client.publish(config.TOPIC_LUFTFEUCHTIGKEIT, humidity_str)
        self.client.publish(config.TOPIC_STATUS, status_json)

        print(f"[{datetime.now().strftime('%H:%M:%S')}] "
              f"Temperatur: {temp_str}°C | Luftfeuchtigkeit: {humidity_str}%")

    def run(self):
        """Hauptschleife des Simulators."""
        self.running = True
        self.connect()

        print(f"\nSimulator gestartet. Publish-Intervall: {config.PUBLISH_INTERVAL}s")
        print(f"Topics: {config.TOPIC_TEMPERATUR}, {config.TOPIC_LUFTFEUCHTIGKEIT}, {config.TOPIC_STATUS}")
        print("Drücke Ctrl+C zum Beenden.\n")

        try:
            while self.running:
                self.update_sensors()
                self.publish_data()
                time.sleep(config.PUBLISH_INTERVAL)
        except KeyboardInterrupt:
            print("\nBeende Simulator...")
        finally:
            self.disconnect()

    def stop(self):
        """Stoppt den Simulator."""
        self.running = False


def main():
    simulator = SensorSimulator()

    def signal_handler(sig, frame):
        simulator.stop()

    signal.signal(signal.SIGINT, signal_handler)
    signal.signal(signal.SIGTERM, signal_handler)

    simulator.run()


if __name__ == "__main__":
    main()
