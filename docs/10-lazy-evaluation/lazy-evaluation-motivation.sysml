package LazyEvaluationMotivation {
    private import FpDiagram::*;

    action def Step {
        in values {
            @FpNodePresentation { :>> label = ""; }
        }
        out result {
            @FpNodePresentation { :>> label = ""; }
        }
    }

    action def FirstThreePrimes {
        item eagerSource {
            out value;
            @FpNodePresentation {
                :>> label = "[2..1000]";
                :>> laneId = "eager";
                :>> laneLabel = "Eager: each step finishes a whole list";
                :>> laneMemberOrder = "0";
            }
        }
        action eagerFilter : Step {
            @FpNodePresentation {
                :>> label = "filter isPrime";
                :>> laneId = "eager";
                :>> laneMemberOrder = "1";
            }
        }
        item storedPrimes {
            inout value;
            @FpNodePresentation {
                :>> label = "168 primes";
                :>> laneId = "eager";
                :>> laneMemberOrder = "2";
            }
        }
        action eagerTake : Step {
            @FpNodePresentation {
                :>> label = "take 3";
                :>> laneId = "eager";
                :>> laneMemberOrder = "3";
            }
        }
        item eagerResult {
            in value;
            @FpNodePresentation {
                :>> label = "[2, 3, 5]";
                :>> role = "value";
                :>> laneId = "eager";
                :>> laneMemberOrder = "4";
            }
        }

        item lazySource {
            out value;
            @FpNodePresentation {
                :>> label = "[2..]";
                :>> laneId = "lazy";
                :>> laneLabel = "Lazy: take pulls one value at a time";
                :>> laneMemberOrder = "0";
            }
        }
        action lazyFilter : Step {
            @FpNodePresentation {
                :>> label = "filter isPrime";
                :>> laneId = "lazy";
                :>> laneMemberOrder = "1";
            }
        }
        action lazyTake : Step {
            @FpNodePresentation {
                :>> label = "take 3";
                :>> laneId = "lazy";
                :>> laneMemberOrder = "3";
            }
        }
        item lazyResult {
            in value;
            @FpNodePresentation {
                :>> label = "[2, 3, 5]";
                :>> role = "value";
                :>> laneId = "lazy";
                :>> laneMemberOrder = "4";
            }
        }

        flow from eagerSource.value to eagerFilter.values { @FpEdgePresentation { :>> label = "999 numbers"; } }
        flow from eagerFilter.result to storedPrimes.value;
        flow from storedPrimes.value to eagerTake.values;
        flow from eagerTake.result to eagerResult.value;
        flow from lazySource.value to lazyFilter.values { @FpEdgePresentation { :>> label = "2, 3, 4, 5"; } }
        flow from lazyFilter.result to lazyTake.values { @FpEdgePresentation { :>> label = "2, 3, 5"; } }
        flow from lazyTake.result to lazyResult.value;
    }

    view diagram : FpActivityView {
        @FpViewPresentation { :>> alignLaneColumns = "true"; }
        doc /* Lazy evaluation stops pulling after three primes */
        expose FirstThreePrimes;
        render fpActivityDiagram;
    }
}
