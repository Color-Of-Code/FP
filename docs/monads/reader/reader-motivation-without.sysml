// SysML v2 — Reader motivation: WITHOUT the Reader monad (bind)
//
// Every helper takes Config as a parameter — even if it uses only one
// field.  The plumbing changes the signal-vs-noise ratio of the API:
// most of every signature is "and a config".  Adding a new helper
// means threading config through every call site.

package ReaderMotivationWithout {
    private import FpDiagram::*;
    private import ScalarValues::String;

    item def Config;
    item def Int;

    action def GetHost {
        in  cfg  : Config;
        out _    : String {
            @FpNodePresentation {
                :>> label = "";
            }
        }
    }

    action def GetPort {
        in  cfg  : Config;
        out _    : Int {
            @FpNodePresentation {
                :>> label = "";
            }
        }
    }

    action def BuildUrl {
        in  cfg     : Config;
        in  host    : String;
        in  portNum : Int;
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "URL";
                :>> label = "";
            }
        }
    }

    action def BuildUrlWithout {
        // input
        item cfg : Config {
            out value : Config;
            @FpNodePresentation {
                :>> role = "type";
                :>> tooltip = "Config — the environment record. Every helper requires it as an argument.";
            }
        }

        // every helper receives cfg explicitly
        action getHost  : GetHost {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "getHost(config) — needs only config.host but takes the whole record.";
            }
        }
        action getPort  : GetPort {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "getPort(config) — needs only config.port but still receives the whole record.";
            }
        }
        action buildUrl : BuildUrl {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "buildUrl(config, host, port) — receives config a third time. Adding a new helper repeats the plumbing.";
            }
        }

        // output
        item url {
            in value;
            @FpNodePresentation {
                :>> label = "URL";
                :>> role = "type";
                :>> tooltip = "URL — the result. Most of the signatures involved were boilerplate.";
            }
        }

        flow from cfg.value to getHost.cfg;
        flow from cfg.value to getPort.cfg;
        flow from cfg.value to buildUrl.cfg;
        flow from getHost._ to buildUrl.host { @FpEdgePresentation { :>> label = "host : String"; } }
        flow from getPort._ to buildUrl.portNum { @FpEdgePresentation { :>> label = "port : Int"; } }
        flow from buildUrl._ to url.value;
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "buildUrl";
        }
        doc /*Without bind: config passed into every function explicitly*/
        expose BuildUrlWithout;
        render fpActivityDiagram;
    }
}

