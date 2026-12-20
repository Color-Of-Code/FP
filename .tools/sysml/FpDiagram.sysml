package FpDiagram {
    private import Views::*;
    private import StandardViewDefinitions::*;
    private import ScalarValues::String;

    metadata def FpNodePresentation {
        attribute label : String;
        attribute typeLabel : String;
        attribute role : String;
        attribute tooltip : String;
        attribute laneId : String;
        attribute laneLabel : String;
        attribute laneOrder : String;
        attribute laneMemberOrder : String;
    }

    metadata def FpViewPresentation {
        attribute name : String;
        attribute direction : String;
        attribute alignLaneColumns : String;
    }

    metadata def FpEdgePresentation {
        attribute label : String;
    }

    view def FpActivityView specializes ActionFlowView;
    view def FpIbdView specializes InterconnectionView;

    rendering fpActivityDiagram : GraphicalRendering;
    rendering fpIbdDiagram : GraphicalRendering;
}
