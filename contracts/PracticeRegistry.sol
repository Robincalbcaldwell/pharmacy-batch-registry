// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

/// @title Pharmacy Batch Authenticity Registry
/// @notice Records authentic medicine batches issued by authorized pharmacies.
contract PracticeRegistry {
    struct Batch {
        bytes32 batchId;
        string medicineName;
        string manufacturer;
        uint256 expiryDate;
        bool active;
        address issuer;
    }

    address public owner;

    mapping(address => bool) private issuers;
    mapping(bytes32 => Batch) private batches;
    bytes32[] private batchIds;

    error NotOwner(address caller);
    error InvalidIssuer(address issuer);
    error IssuerAlreadyAdded(address issuer);
    error IssuerNotFound(address issuer);
    error NotIssuer(address caller);
    error InvalidBatchId();
    error EmptyMedicineName();
    error EmptyManufacturer();
    error InvalidExpiryDate(uint256 expiryDate, uint256 currentTime);
    error BatchAlreadyExists(bytes32 batchId);
    error BatchNotFound(bytes32 batchId);
    error NotBatchIssuer(address caller, address issuer);
    error BatchAlreadyRevoked(bytes32 batchId);

    event IssuerAdded(address indexed issuer);
    event IssuerRemoved(address indexed issuer);
    event BatchRegistered(
        bytes32 indexed batchId,
        address indexed issuer,
        string medicineName
    );
    event BatchRevoked(bytes32 indexed batchId, address indexed issuer);

    modifier onlyOwner() {
        if (msg.sender != owner) {
            revert NotOwner(msg.sender);
        }
        _;
    }

    modifier onlyIssuer() {
        if (!issuers[msg.sender]) {
            revert NotIssuer(msg.sender);
        }
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function addIssuer(address issuer) external onlyOwner {
        if (issuer == address(0)) {
            revert InvalidIssuer(issuer);
        }
        if (issuers[issuer]) {
            revert IssuerAlreadyAdded(issuer);
        }

        issuers[issuer] = true;
        emit IssuerAdded(issuer);
    }

    function removeIssuer(address issuer) external onlyOwner {
        if (issuer == address(0)) {
            revert InvalidIssuer(issuer);
        }
        if (!issuers[issuer]) {
            revert IssuerNotFound(issuer);
        }

        issuers[issuer] = false;
        emit IssuerRemoved(issuer);
    }

    function registerBatch(
        bytes32 batchId,
        string calldata medicineName,
        string calldata manufacturer,
        uint256 expiryDate
    ) external onlyIssuer {
        if (batchId == bytes32(0)) {
            revert InvalidBatchId();
        }
        if (bytes(medicineName).length == 0) {
            revert EmptyMedicineName();
        }
        if (bytes(manufacturer).length == 0) {
            revert EmptyManufacturer();
        }
        if (expiryDate <= block.timestamp) {
            revert InvalidExpiryDate(expiryDate, block.timestamp);
        }
        if (batches[batchId].issuer != address(0)) {
            revert BatchAlreadyExists(batchId);
        }

        batches[batchId] = Batch({
            batchId: batchId,
            medicineName: medicineName,
            manufacturer: manufacturer,
            expiryDate: expiryDate,
            active: true,
            issuer: msg.sender
        });
        batchIds.push(batchId);

        emit BatchRegistered(batchId, msg.sender, medicineName);
    }

    function revokeBatch(bytes32 batchId) external onlyIssuer {
        Batch storage batch = batches[batchId];

        if (batch.issuer == address(0)) {
            revert BatchNotFound(batchId);
        }
        if (batch.issuer != msg.sender) {
            revert NotBatchIssuer(msg.sender, batch.issuer);
        }
        if (!batch.active) {
            revert BatchAlreadyRevoked(batchId);
        }

        batch.active = false;
        emit BatchRevoked(batchId, msg.sender);
    }

    function verifyBatch(bytes32 batchId) external view returns (bool) {
        Batch storage batch = batches[batchId];

        if (batch.issuer == address(0)) {
            revert BatchNotFound(batchId);
        }

        return batch.active && block.timestamp <= batch.expiryDate;
    }

    function getBatch(bytes32 batchId) external view returns (Batch memory) {
        Batch storage batch = batches[batchId];

        if (batch.issuer == address(0)) {
            revert BatchNotFound(batchId);
        }

        return batch;
    }

    function isIssuer(address account) external view returns (bool) {
        return issuers[account];
    }

    function batchCount() external view returns (uint256) {
        return batchIds.length;
    }
}
