// SysML v2 — Prob motivation: WITHOUT the Prob monad (bind)
//
// Joint distribution computed by hand: outer loop over the coin
// distribution, inner loop over the conditional die distribution,
// multiply probabilities, then flatten the nested list.  Probability
// arithmetic is manual; an off-by-one in the multiplication produces
// a result that still LOOKS like a distribution but doesn't sum to 1.

package ProbMotivationWithout {
    private import FpDiagram::*;

    action def OuterLoop {
        in  coin {
            @FpNodePresentation {
                :>> typeLabel = "Prob CoinFace";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "(CoinFace, p_coin)";
                :>> label = "";
            }
        }
    }

    action def Multiply {
        in  pCoin {
            @FpNodePresentation {
                :>> typeLabel = "Float";
            }
        }
        in  pScore {
            @FpNodePresentation {
                :>> typeLabel = "Float";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "Float";
                :>> label = "";
            }
        }
    }

    action def Flatten {
        in  nested {
            @FpNodePresentation {
                :>> typeLabel = "[[ (Int, Float) ]]";
            }
        }
        out _ {
            @FpNodePresentation {
                :>> typeLabel = "[(Int, Float)]";
                :>> label = "";
            }
        }
    }

    action def CoinThenDieWithout {
        // input
        item coin {
            out value;
            @FpNodePresentation {
                :>> label = "Prob CoinFace";
                :>> role = "type";
                :>> tooltip = "Prob CoinFace — the coin distribution as a list of (face, probability) pairs.";
            }
        }

        // manual outer loop, manual multiply, manual flatten
        action outer    : OuterLoop {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "for (face, p_coin) in coin — opens an outer loop; the inner loop over the die's conditional distribution is implied inside multiply.";
            }
        }
        action multiply : Multiply {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "p_coin * p_score — multiply marginal × conditional by hand. Off-by-one here is invisible until totals don't sum to one.";
            }
        }
        action flatten  : Flatten {
            @FpNodePresentation {
                :>> role = "function";
                :>> tooltip = "Flatten the nested [[ (Int, Float) ]] back into a single distribution.";
            }
        }

        // output
        item outResult {
            in value;
            @FpNodePresentation {
                :>> label = "[(Int, Float)]";
                :>> role = "type";
                :>> tooltip = "[(Int, Float)] — the joint distribution, hand-built.";
            }
        }

        flow from coin.value to outer.coin;
        flow from outer._ to multiply.pCoin { @FpEdgePresentation { :>> label = "for (face, p_coin)"; } }
        flow from multiply._ to flatten.nested { @FpEdgePresentation { :>> label = "p_coin * p_score"; } }
        flow from flatten._ to outResult.value;
    }
    view diagram : FpActivityView {
        @FpViewPresentation {
            :>> name = "coinThenDie";
        }
        doc /*Without bind: manual nested loop and probability arithmetic*/
        expose CoinThenDieWithout;
        render fpActivityDiagram;
    }
}

