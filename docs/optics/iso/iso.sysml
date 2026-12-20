package IsoOptic {
    private import FpDiagram::*;

    part def Email;
    part def String;

    part def EmailIso {
        part email : Email;
        part iso {
            @FpNodePresentation {
                :>> typeLabel = "Iso Email String";
            }
        }

        part viewOp {
            @FpNodePresentation {
                :>> typeLabel = "view";
            }
        }
        part text : String;
        part reviewOp {
            @FpNodePresentation {
                :>> typeLabel = "review";
            }
        }
        part rebuiltEmail : Email;

        connection connect iso to viewOp;
        connection connect email to viewOp;
        connection connect viewOp to text;
        connection connect iso to reviewOp;
        connection connect text to reviewOp;
        connection connect reviewOp to rebuiltEmail;
    }

    view diagram : FpIbdView {
        doc /*Iso converts losslessly in both directions*/
        expose EmailIso;
        render fpIbdDiagram;
    }
}
