const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("PracticeRegistry", function () {
  const BATCH_ID = ethers.keccak256(ethers.toUtf8Bytes("BATCH-2026-001"));
  const MEDICINE = "Amoxicillin 500mg";
  const MANUFACTURER = "HealthChem Laboratories";

  async function deployFixture() {
    const [owner, issuer, otherIssuer, stranger] =
      await ethers.getSigners();
    const Registry = await ethers.getContractFactory("PracticeRegistry");
    const registry = await Registry.deploy();
    await registry.waitForDeployment();
    return { registry, owner, issuer, otherIssuer, stranger };
  }

  async function addIssuerAndRegister(
    registry,
    owner,
    issuer,
    expiryDate
  ) {
    await registry.connect(owner).addIssuer(issuer.address);
    await registry
      .connect(issuer)
      .registerBatch(
        BATCH_ID,
        MEDICINE,
        MANUFACTURER,
        expiryDate
      );
  }

  it("sets the deployer as owner", async function () {
    const { registry, owner } = await deployFixture();
    expect(await registry.owner()).to.equal(owner.address);
  });

  it("adds an issuer and emits IssuerAdded", async function () {
    const { registry, owner, issuer } = await deployFixture();

    await expect(registry.connect(owner).addIssuer(issuer.address))
      .to.emit(registry, "IssuerAdded")
      .withArgs(issuer.address);
    expect(await registry.isIssuer(issuer.address)).to.equal(true);
  });

  it("reverts addIssuer for a non-owner", async function () {
    const { registry, issuer, stranger } = await deployFixture();

    await expect(registry.connect(stranger).addIssuer(issuer.address))
      .to.be.revertedWithCustomError(registry, "NotOwner")
      .withArgs(stranger.address);
  });

  it("reverts addIssuer for the zero address", async function () {
    const { registry, owner } = await deployFixture();

    await expect(registry.connect(owner).addIssuer(ethers.ZeroAddress))
      .to.be.revertedWithCustomError(registry, "InvalidIssuer")
      .withArgs(ethers.ZeroAddress);
  });

  it("reverts addIssuer for an existing issuer", async function () {
    const { registry, owner, issuer } = await deployFixture();
    await registry.connect(owner).addIssuer(issuer.address);

    await expect(registry.connect(owner).addIssuer(issuer.address))
      .to.be.revertedWithCustomError(registry, "IssuerAlreadyAdded")
      .withArgs(issuer.address);
  });

  it("removes an issuer and emits IssuerRemoved", async function () {
    const { registry, owner, issuer } = await deployFixture();
    await registry.connect(owner).addIssuer(issuer.address);

    await expect(registry.connect(owner).removeIssuer(issuer.address))
      .to.emit(registry, "IssuerRemoved")
      .withArgs(issuer.address);
    expect(await registry.isIssuer(issuer.address)).to.equal(false);
  });

  it("reverts removeIssuer for a non-owner", async function () {
    const { registry, owner, issuer, stranger } = await deployFixture();
    await registry.connect(owner).addIssuer(issuer.address);

    await expect(registry.connect(stranger).removeIssuer(issuer.address))
      .to.be.revertedWithCustomError(registry, "NotOwner")
      .withArgs(stranger.address);
  });

  it("reverts removeIssuer for the zero address", async function () {
    const { registry, owner } = await deployFixture();

    await expect(registry.connect(owner).removeIssuer(ethers.ZeroAddress))
      .to.be.revertedWithCustomError(registry, "InvalidIssuer")
      .withArgs(ethers.ZeroAddress);
  });

  it("reverts removeIssuer for an unknown issuer", async function () {
    const { registry, owner, issuer } = await deployFixture();

    await expect(registry.connect(owner).removeIssuer(issuer.address))
      .to.be.revertedWithCustomError(registry, "IssuerNotFound")
      .withArgs(issuer.address);
  });

  it("registers a pharmacy batch and emits BatchRegistered", async function () {
    const { registry, owner, issuer } = await deployFixture();
    const expiryDate = (await time.latest()) + 365 * 24 * 60 * 60;
    await registry.connect(owner).addIssuer(issuer.address);

    await expect(
      registry
        .connect(issuer)
        .registerBatch(BATCH_ID, MEDICINE, MANUFACTURER, expiryDate)
    )
      .to.emit(registry, "BatchRegistered")
      .withArgs(BATCH_ID, issuer.address, MEDICINE);

    const batch = await registry.getBatch(BATCH_ID);
    expect(batch.batchId).to.equal(BATCH_ID);
    expect(batch.medicineName).to.equal(MEDICINE);
    expect(batch.manufacturer).to.equal(MANUFACTURER);
    expect(batch.expiryDate).to.equal(expiryDate);
    expect(batch.active).to.equal(true);
    expect(batch.issuer).to.equal(issuer.address);
    expect(await registry.batchCount()).to.equal(1);
  });

  it("reverts registerBatch for a non-issuer", async function () {
    const { registry, stranger } = await deployFixture();
    const expiryDate = (await time.latest()) + 1000;

    await expect(
      registry
        .connect(stranger)
        .registerBatch(BATCH_ID, MEDICINE, MANUFACTURER, expiryDate)
    )
      .to.be.revertedWithCustomError(registry, "NotIssuer")
      .withArgs(stranger.address);
  });

  it("reverts registerBatch for a zero batch ID", async function () {
    const { registry, owner, issuer } = await deployFixture();
    const expiryDate = (await time.latest()) + 1000;
    await registry.connect(owner).addIssuer(issuer.address);

    await expect(
      registry
        .connect(issuer)
        .registerBatch(
          ethers.ZeroHash,
          MEDICINE,
          MANUFACTURER,
          expiryDate
        )
    ).to.be.revertedWithCustomError(registry, "InvalidBatchId");
  });

  it("reverts registerBatch for an empty medicine name", async function () {
    const { registry, owner, issuer } = await deployFixture();
    const expiryDate = (await time.latest()) + 1000;
    await registry.connect(owner).addIssuer(issuer.address);

    await expect(
      registry
        .connect(issuer)
        .registerBatch(BATCH_ID, "", MANUFACTURER, expiryDate)
    ).to.be.revertedWithCustomError(registry, "EmptyMedicineName");
  });

  it("reverts registerBatch for an empty manufacturer", async function () {
    const { registry, owner, issuer } = await deployFixture();
    const expiryDate = (await time.latest()) + 1000;
    await registry.connect(owner).addIssuer(issuer.address);

    await expect(
      registry
        .connect(issuer)
        .registerBatch(BATCH_ID, MEDICINE, "", expiryDate)
    ).to.be.revertedWithCustomError(registry, "EmptyManufacturer");
  });

  it("reverts registerBatch for a past expiry date", async function () {
    const { registry, owner, issuer } = await deployFixture();
    const now = await time.latest();
    await registry.connect(owner).addIssuer(issuer.address);

    await expect(
      registry
        .connect(issuer)
        .registerBatch(BATCH_ID, MEDICINE, MANUFACTURER, now)
    ).to.be.revertedWithCustomError(registry, "InvalidExpiryDate");
  });

  it("reverts registerBatch for a duplicate batch", async function () {
    const { registry, owner, issuer } = await deployFixture();
    const expiryDate = (await time.latest()) + 1000;
    await addIssuerAndRegister(registry, owner, issuer, expiryDate);

    await expect(
      registry
        .connect(issuer)
        .registerBatch(BATCH_ID, MEDICINE, MANUFACTURER, expiryDate)
    )
      .to.be.revertedWithCustomError(registry, "BatchAlreadyExists")
      .withArgs(BATCH_ID);
  });

  it("verifies an active, unexpired batch", async function () {
    const { registry, owner, issuer } = await deployFixture();
    const expiryDate = (await time.latest()) + 1000;
    await addIssuerAndRegister(registry, owner, issuer, expiryDate);

    expect(await registry.verifyBatch(BATCH_ID)).to.equal(true);
  });

  it("returns false for an expired batch", async function () {
    const { registry, owner, issuer } = await deployFixture();
    const expiryDate = (await time.latest()) + 100;
    await addIssuerAndRegister(registry, owner, issuer, expiryDate);

    await time.increaseTo(expiryDate + 1);
    expect(await registry.verifyBatch(BATCH_ID)).to.equal(false);
  });

  it("reverts verifyBatch for an unknown batch", async function () {
    const { registry } = await deployFixture();

    await expect(registry.verifyBatch(BATCH_ID))
      .to.be.revertedWithCustomError(registry, "BatchNotFound")
      .withArgs(BATCH_ID);
  });

  it("reverts getBatch for an unknown batch", async function () {
    const { registry } = await deployFixture();

    await expect(registry.getBatch(BATCH_ID))
      .to.be.revertedWithCustomError(registry, "BatchNotFound")
      .withArgs(BATCH_ID);
  });

  it("revokes a batch and emits BatchRevoked", async function () {
    const { registry, owner, issuer } = await deployFixture();
    const expiryDate = (await time.latest()) + 1000;
    await addIssuerAndRegister(registry, owner, issuer, expiryDate);

    await expect(registry.connect(issuer).revokeBatch(BATCH_ID))
      .to.emit(registry, "BatchRevoked")
      .withArgs(BATCH_ID, issuer.address);

    const batch = await registry.getBatch(BATCH_ID);
    expect(batch.active).to.equal(false);
    expect(await registry.verifyBatch(BATCH_ID)).to.equal(false);
  });

  it("reverts revokeBatch for a non-issuer", async function () {
    const { registry, stranger } = await deployFixture();

    await expect(registry.connect(stranger).revokeBatch(BATCH_ID))
      .to.be.revertedWithCustomError(registry, "NotIssuer")
      .withArgs(stranger.address);
  });

  it("reverts revokeBatch for an unknown batch", async function () {
    const { registry, owner, issuer } = await deployFixture();
    await registry.connect(owner).addIssuer(issuer.address);

    await expect(registry.connect(issuer).revokeBatch(BATCH_ID))
      .to.be.revertedWithCustomError(registry, "BatchNotFound")
      .withArgs(BATCH_ID);
  });

  it("reverts revokeBatch when another issuer is not the batch issuer", async function () {
    const { registry, owner, issuer, otherIssuer } = await deployFixture();
    const expiryDate = (await time.latest()) + 1000;
    await addIssuerAndRegister(registry, owner, issuer, expiryDate);
    await registry.connect(owner).addIssuer(otherIssuer.address);

    await expect(registry.connect(otherIssuer).revokeBatch(BATCH_ID))
      .to.be.revertedWithCustomError(registry, "NotBatchIssuer")
      .withArgs(otherIssuer.address, issuer.address);
  });

  it("reverts revokeBatch for an already revoked batch", async function () {
    const { registry, owner, issuer } = await deployFixture();
    const expiryDate = (await time.latest()) + 1000;
    await addIssuerAndRegister(registry, owner, issuer, expiryDate);
    await registry.connect(issuer).revokeBatch(BATCH_ID);

    await expect(registry.connect(issuer).revokeBatch(BATCH_ID))
      .to.be.revertedWithCustomError(registry, "BatchAlreadyRevoked")
      .withArgs(BATCH_ID);
  });

  it("returns false for an unregistered issuer", async function () {
    const { registry, stranger } = await deployFixture();
    expect(await registry.isIssuer(stranger.address)).to.equal(false);
  });

  it("returns zero batches before registration", async function () {
    const { registry } = await deployFixture();
    expect(await registry.batchCount()).to.equal(0);
  });
});
