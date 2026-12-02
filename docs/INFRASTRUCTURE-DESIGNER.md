# Infrastructure Designer

Sign in as a CloudOps engineer and select **Infrastructure Designer** in the
portal. The canvas starts with a sample network, load balancer, two compute
nodes and a database. Select a card to edit its name, configuration or upstream
connection. Choose a node type and select **Add node** to expand the design.
Removing a node disconnects its immediate downstream nodes and keeps them on
the canvas.

**Save blueprint** replaces the saved draft for this CloudOps account on this
browser and site. **Load blueprint** replaces the open canvas with that draft.
Reloading the page opens the sample until you load your draft. Clearing site
data removes saved drafts.

## Blueprint format

```json
{
  "version": 1,
  "nodes": [
    {
      "id": "network-1",
      "type": "network",
      "name": "Application VPC",
      "configuration": "10.0.0.0/16",
      "upstreamId": null
    },
    {
      "id": "load-balancer-1",
      "type": "load-balancer",
      "name": "Public entry point",
      "configuration": "HTTPS :443",
      "upstreamId": "network-1"
    }
  ]
}
```

| Field | Rule |
| --- | --- |
| `version` | Must equal `1`. |
| `nodes` | Array of up to 24 nodes. An empty array is valid. |
| `id` | Unique within the blueprint, 1–64 lowercase ASCII letters, digits or hyphens. |
| `type` | `network`, `load-balancer`, `compute` or `database`. |
| `name` | At least one non-whitespace character and at most 60 characters. |
| `configuration` | Free text up to 100 characters. The editor labels it Address range, Listener, Workload or Engine by node type. |
| `upstreamId` | `null` or the ID of a node from the immediately preceding tier. Networks always use `null`. |

Connections run from network to load balancer to compute to database. The
canvas calculates positions from node type and array order. A node can have
one upstream connection and multiple downstream connections. Unconnected
nodes are valid drafts.

## Milestone limits

The designer uses a fixed tier layout with horizontal scrolling for wider
drafts. It has one saved slot per account on the current browser and site, with
no sharing or cross-device sync. The format validates the blueprint structure
and connection rules. Configuration values are planning notes and receive no
provider or deployment validation. This milestone includes manual editing
only. It has no AI API integration, infrastructure code generation, or
provisioning.
