import UIKit
import Capacitor

// Registers Viktio's own native plugins with the Capacitor bridge.
class ViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(ViktioAlarmPlugin())
    }
}
