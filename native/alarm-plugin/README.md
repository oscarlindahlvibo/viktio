# Fristående Capacitor-skelett för native-larm

Swift- och Kotlin-klasserna visar hur en Capacitor-brygga kan läsa AlarmKit-auktorisering respektive Androids inställningar för exakta larm, notiser och helskärm. `ViktioNativeAlarm.getCapabilities()` returnerar `backend` och den aktuella plattformens behörigheter.

Koden ligger utanför appens byggmål. Första steget i en separat prototyp är att registrera klasserna i respektive Capacitor-brygga och verifiera status på riktiga telefoner. Schemaläggning, avbokning, ringaktivitet, App Intents, manifest och Xcode-konfiguration ingår i nästa steg. [Native-förstudien](../../docs/larm/native.md)
