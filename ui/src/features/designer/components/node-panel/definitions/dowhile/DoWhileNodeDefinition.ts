import React from "react";
import LoopIcon from "@mui/icons-material/Loop";
import TuneIcon from "@mui/icons-material/Tune";
import DataObjectIcon from "@mui/icons-material/DataObject";
import QueryStatsIcon from "@mui/icons-material/QueryStats";
import ReceiptLongIcon from "@mui/icons-material/ReceiptLong";
import type { WeaverNodeDefinition } from "../../nodeDefinition.types";
import { DoWhileNodeConfig } from "./DoWhileNodeConfig";
import { exportDoWhileActionData } from "@/features/designer/components/actions/dowhile/model/doWhileDto";

export const DoWhileNodeDefinition: WeaverNodeDefinition = {
  type: "DO_WHILE",
  label: "Do While",
  description: "Repeat loop body sequentially while condition holds or over a list",
  icon: React.createElement(LoopIcon, { fontSize: "small" }),
  defaultTab: "configuration",
  ConfigurationComponent: DoWhileNodeConfig,
  serializeForJson: (node) => exportDoWhileActionData(node?.data as any, node?.id, node?.position),
  tabs: [
    {
      id: "configuration",
      label: "Configuration",
      icon: React.createElement(TuneIcon, { fontSize: "small" }),
      render: "configuration",
    },
    {
      id: "json",
      label: "JSON",
      icon: React.createElement(DataObjectIcon, { fontSize: "small" }),
      render: "json",
    },
    {
      id: "result",
      label: "Result",
      icon: React.createElement(QueryStatsIcon, { fontSize: "small" }),
      render: "result",
    },
    {
      id: "logs",
      label: "Logs",
      icon: React.createElement(ReceiptLongIcon, { fontSize: "small" }),
      render: "logs",
    },
  ],
};
