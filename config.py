"""
Konfiguration für den MQTT Serverraum-Simulator
"""

# MQTT Broker Einstellungen
MQTT_BROKER_HOST = "localhost"
MQTT_BROKER_PORT = 1883
MQTT_CLIENT_ID = "serverraum_simulator"

# MQTT Topics
TOPIC_TEMPERATUR = "serverraum/temperatur"
TOPIC_LUFTFEUCHTIGKEIT = "serverraum/luftfeuchtigkeit"
TOPIC_STATUS = "serverraum/status"

# Publish-Intervall in Sekunden
PUBLISH_INTERVAL = 5

# Sensor-Simulationsbereiche
TEMPERATUR_MIN = 18.0  # °C
TEMPERATUR_MAX = 28.0  # °C
TEMPERATUR_START = 22.0  # °C (Startwert)

LUFTFEUCHTIGKEIT_MIN = 30.0  # %
LUFTFEUCHTIGKEIT_MAX = 60.0  # %
LUFTFEUCHTIGKEIT_START = 45.0  # % (Startwert)

# Simulationsparameter
MAX_CHANGE_TEMP = 0.5  # Maximale Änderung pro Intervall in °C
MAX_CHANGE_HUMIDITY = 2.0  # Maximale Änderung pro Intervall in %
ANOMALY_CHANCE = 0.05  # 5% Chance für eine Anomalie
