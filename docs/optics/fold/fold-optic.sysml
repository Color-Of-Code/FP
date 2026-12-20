package FoldOptic {
    private import FpDiagram::*;

    part def Cart;
    part def toListOf;

    part def FoldComposition {
        part orders {
            @FpNodePresentation {
                :>> typeLabel = "Fold Cart Order";
            }
        }
        part price {
            @FpNodePresentation {
                :>> typeLabel = "Fold Order Double";
            }
        }
        part compose {
            @FpNodePresentation {
                :>> typeLabel = "optic composition";
            }
        }
        part prices {
            @FpNodePresentation {
                :>> typeLabel = "Fold Cart Double";
            }
        }

        part cart : Cart;
        part collect : toListOf;
        part allPrices {
            @FpNodePresentation {
                :>> typeLabel = "[Double]";
            }
        }

        connection connect orders to compose;
        connection connect price to compose;
        connection connect compose to prices;
        connection connect cart to collect;
        connection connect prices to collect;
        connection connect collect to allPrices;
    }

    view diagram : FpIbdView {
        doc /*Fold composes read-only paths to collect zero or more values*/
        expose FoldComposition;
        render fpIbdDiagram;
    }
}
