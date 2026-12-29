const express = require("express");
const router = express.Router();

const dataPermissionController = require("../controllers/data-permission.controller");

router.get("/metadata", dataPermissionController.getMetadata);
router.get("/my-rules", dataPermissionController.getMyRules);

router
  .route("/")
  .get(dataPermissionController.listRules)
  .post(dataPermissionController.createRule)
  .put(dataPermissionController.updateRule)
  .delete(dataPermissionController.deleteRule);

router.put("/:id", dataPermissionController.updateRule);
router.patch("/:id/toggle", dataPermissionController.toggleRule);
router.delete("/:id", dataPermissionController.deleteRule);

module.exports = router;
